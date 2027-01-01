/**
 * SessionStore - Handles persistence of session data using JSONL format.
 *
 * Storage structure:
 * ~/.hamuna/
 * ├── sessions.json          # Array of SessionMetadata (index)
 * └── sessions/
 *     ├── {session-id}.jsonl  # Messages in JSONL format (append-only)
 *     └── ...
 *
 * JSONL Benefits:
 * - O(1) append for new messages (no full file rewrite)
 * - Crash recovery: partial writes don't corrupt history
 * - Concurrent safety: append is atomic on most filesystems
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync, statSync, renameSync, closeSync, fstatSync, openSync, readSync } from 'fs';
import { appendFile, open, rename, writeFile } from 'fs/promises';
import { homedir } from 'os';
import { join } from 'path';

import type { SessionMetadata, SessionData, SessionMessage, SessionStats } from './types/session';
import { createSessionMetadata, generateSessionTitle } from './types/session';
import { CODEX_SUBSCRIPTION_PROVIDER_ID } from '../shared/config-types';
import { isSystemMaintenanceSession } from '../shared/managedScheduledJob';
import {
    normalizeSessionOrigin,
    type RegisteredAgentSessionOrigin,
    type SessionOrigin,
} from '../shared/session-origin';
import { stripBom } from '../shared/utils';
import { BoundedMap } from '../shared/boundedMap';
import { workspacePathsEqual } from '../shared/workspacePath';
import { ensureDirSync } from './utils/fs-utils';
import { withFileLock } from './utils/file-lock';
import { countNonEmptyJsonlLinesAsync } from './utils/jsonl-line-count';
import { elapsedMs, emitPerfTrace, nowMs } from './utils/perf-trace';
import { normalizeSessionRuntimeIdentity } from './utils/session-runtime-identity';
import { createGlobalUsageSessionScan, createSessionDetailedUsageScan, foldSessionDetailedStatsRow, foldUsageStatsRow } from './utils/usage-stats';
import { stripLegacyInlineImageToolResults } from './utils/tool-result-attachments';
import { normalizeSessionMessagePageLimit } from './utils/session-message-pagination';
import { resolveLastVisibleTurnPreview } from './utils/session-message-preview';

// Only rows big enough to carry an inline base64 image can be legacy-bloated;
// keeps normal session reads on the zero-copy path.
const LEGACY_INLINE_MEDIA_LINE_MIN_CHARS = 100_000;

const HAMUNA_DIR = join(homedir(), '.hamuna');
const SESSIONS_FILE = join(HAMUNA_DIR, 'sessions.json');
const SESSIONS_DIR = join(HAMUNA_DIR, 'sessions');
const ATTACHMENTS_DIR = join(HAMUNA_DIR, 'attachments');
const SESSIONS_TMP_FILE = join(HAMUNA_DIR, 'sessions.json.tmp');
const SESSIONS_LOCK_FILE = join(HAMUNA_DIR, 'sessions.lock');
const SESSIONS_LOCK_DIR = join(HAMUNA_DIR, 'session-locks');
const LOCK_TIMEOUT_MS = 5000;
const LOCK_STALE_MS = 30000;

/**
 * Line count cache for JSONL files
 * Avoids repeated file reads when appending messages
 * Cache is per-process (each Sidecar maintains its own cache)
 */
// One entry per session id the sidecar has touched. deleteSession is the only
// explicit removal, so a long-lived sidecar (cron / background completions)
// otherwise keeps every historical session id forever. The cap is well above
// any real working set and only guards pathological accumulation.
const lineCountCache = new BoundedMap<string, number>(2048);

class CorruptSessionsIndexError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CorruptSessionsIndexError';
    }
}

function isSessionMetadataLike(entry: unknown): entry is SessionMetadata {
    return Boolean(
        entry &&
        typeof entry === 'object' &&
        typeof (entry as { id?: unknown }).id === 'string'
    );
}

function dedupeSessionMetadata(sessions: SessionMetadata[]): SessionMetadata[] {
    const byId = new Map<string, SessionMetadata>();
    for (const session of sessions) {
        byId.set(session.id, session);
    }
    return [...byId.values()];
}

/**
 * Get cached line count, reading from file only on cache miss
 */
async function getCachedLineCount(sessionId: string, filePath: string): Promise<number> {
    const cached = lineCountCache.get(sessionId);
    if (cached !== undefined) {
        emitPerfTrace({
            trace: 'storage_io',
            phase: 'line_count_cache_hit',
            sessionId,
            count: cached,
            status: 'ok',
        });
        return cached;
    }
    // Cold start: scan the file without blocking the event loop.
    const start = nowMs();
    const count = await countNonEmptyJsonlLinesAsync(filePath);
    let sizeBytes: number | undefined;
    try {
        sizeBytes = existsSync(filePath) ? statSync(filePath).size : 0;
    } catch {
        sizeBytes = undefined;
    }
    emitPerfTrace({
        trace: 'storage_io',
        phase: 'line_count_cache_miss',
        sessionId,
        durationMs: elapsedMs(start),
        sizeBytes,
        count,
        status: 'ok',
    });
    lineCountCache.set(sessionId, count);
    return count;
}

/**
 * Update cached line count after appending messages
 */
function incrementLineCount(sessionId: string, delta: number): void {
    const current = lineCountCache.get(sessionId) ?? 0;
    lineCountCache.set(sessionId, current + delta);
}

/**
 * Clear line count cache for a session (on delete)
 */
function clearLineCountCache(sessionId: string): void {
    lineCountCache.delete(sessionId);
}

/**
 * File locking for sessions.json + per-session JSONL concurrent access safety.
 *
 * Pattern 5 §5.4 invariant: no synchronous event-loop blocking. We use the
 * shared async {@link withFileLock} helper (atomic mkdir lock, polled with
 * setTimeout — never Atomics.wait, never busy-spin). This forces all writer
 * paths in SessionStore to be async, and callers cascade `await` accordingly.
 *
 * Stale-recovery rules (delegated to withFileLock):
 *   - lockdir owner file format: `node:<pid>` / `rust:<pid>` / `renderer:<ts>`
 *   - lockdir age > LOCK_STALE_MS AND owner pid dead → broken automatically.
 *   - renderer:* owners (no observable pid) → age-only break.
 *
 * Lock hold time is ~1ms per call (single append + sessions.json stats update).
 */
async function withSessionsLock<T>(fn: () => Promise<T>): Promise<T> {
    return withFileLock(
        { lockPath: SESSIONS_LOCK_FILE, timeoutMs: LOCK_TIMEOUT_MS, staleMs: LOCK_STALE_MS },
        fn,
    );
}

/**
 * Per-session JSONL writer lock. Serializes append + rewind on
 * `<session>.jsonl` against any other writer (cross-tab cron, background
 * completion, future multi-owner cases).
 */
async function withSessionFileLock<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
    const safeId = sessionId.replace(/[^a-zA-Z0-9-]/g, '_');
    if (!existsSync(SESSIONS_LOCK_DIR)) {
        try { mkdirSync(SESSIONS_LOCK_DIR, { recursive: true }); } catch { /* ignore — withFileLock will surface acquire failures */ }
    }
    const lockPath = join(SESSIONS_LOCK_DIR, `${safeId}.jsonl.lock`);
    return withFileLock(
        { lockPath, timeoutMs: LOCK_TIMEOUT_MS, staleMs: LOCK_STALE_MS },
        fn,
    );
}

/**
 * Atomic write: write to tmp file then rename.
 * Prevents data loss from partial writes (process crash / power loss).
 * rename() is atomic on POSIX (macOS/Linux) and near-atomic on Windows (NTFS MoveFileEx).
 * Async: on Windows a 156KB write measured ~100ms (AV scan), and sync fs calls
 * stalled the sidecar event loop (SSE chunks, other HTTP requests) for that long.
 * Callers all hold the sessions lock, so the shared tmp path stays serialized.
 */
async function atomicWriteSessionsFile(content: string): Promise<void> {
    const start = nowMs();
    await writeFile(SESSIONS_TMP_FILE, content, 'utf-8');
    await rename(SESSIONS_TMP_FILE, SESSIONS_FILE);
    sessionsIndexReadCache = null;
    emitPerfTrace({
        trace: 'storage_io',
        phase: 'sessions_metadata_write',
        durationMs: elapsedMs(start),
        sizeBytes: Buffer.byteLength(content, 'utf-8'),
        status: 'ok',
    });
}

function parseSessionsIndex(content: string): SessionMetadata[] {
    let parsed: unknown;
    try {
        parsed = JSON.parse(stripBom(content));
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new CorruptSessionsIndexError(`sessions.json is not valid JSON: ${detail}`);
    }

    if (!Array.isArray(parsed)) {
        throw new CorruptSessionsIndexError('sessions.json must contain a SessionMetadata array.');
    }

    const malformedIndex = parsed.findIndex(entry => !isSessionMetadataLike(entry));
    if (malformedIndex >= 0) {
        throw new CorruptSessionsIndexError(`sessions.json entry at index ${malformedIndex} is not valid SessionMetadata.`);
    }

    return (parsed as SessionMetadata[]).map(normalizeSessionRuntimeIdentity);
}

function extractCompleteSessionMetadataObjects(content: string): SessionMetadata[] {
    const sessions: SessionMetadata[] = [];
    const text = stripBom(content);
    let depth = 0;
    let objectStart = -1;
    let inString = false;
    let escaped = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (char === '\\') {
                escaped = true;
            } else if (char === '"') {
                inString = false;
            }
            continue;
        }

        if (char === '"') {
            inString = true;
            continue;
        }

        if (char === '{') {
            if (depth === 0) {
                objectStart = i;
            }
            depth++;
            continue;
        }

        if (char === '}' && depth > 0) {
            depth--;
            if (depth === 0 && objectStart >= 0) {
                const candidate = text.slice(objectStart, i + 1);
                objectStart = -1;
                try {
                    const parsed = JSON.parse(candidate) as unknown;
                    if (isSessionMetadataLike(parsed)) {
                        sessions.push(parsed);
                    }
                } catch {
                    // Ignore this object; recovery is best-effort and never
                    // mutates the original corrupt file before it is backed up.
                }
            }
        }
    }

    return sessions;
}

function recoverSessionsIndexFromContent(content: string): SessionMetadata[] {
    try {
        const parsed = JSON.parse(stripBom(content)) as unknown;
        if (Array.isArray(parsed)) {
            return dedupeSessionMetadata(parsed.filter(isSessionMetadataLike).map(normalizeSessionRuntimeIdentity));
        }
    } catch {
        // Fall through to structural scan for truncated or partially written JSON.
    }

    return dedupeSessionMetadata(
        extractCompleteSessionMetadataObjects(content).map(normalizeSessionRuntimeIdentity),
    );
}

function readTmpSessionsIndexStrict(): SessionMetadata[] | null {
    if (!existsSync(SESSIONS_TMP_FILE)) {
        return null;
    }

    try {
        if (existsSync(SESSIONS_FILE)) {
            const tmpStat = statSync(SESSIONS_TMP_FILE);
            const mainStat = statSync(SESSIONS_FILE);
            if (tmpStat.mtimeMs < mainStat.mtimeMs) {
                console.warn('[SessionStore] Ignoring stale sessions.json.tmp during corrupt-index recovery.');
                return null;
            }
        }
        return parseSessionsIndex(readFileSync(SESSIONS_TMP_FILE, 'utf-8'));
    } catch (error) {
        console.warn('[SessionStore] Ignoring invalid sessions.json.tmp during corrupt-index recovery:', error);
        return null;
    }
}

function recoverSessionsIndexCandidates(): SessionMetadata[] {
    const corruptContent = existsSync(SESSIONS_FILE) ? readFileSync(SESSIONS_FILE, 'utf-8') : '';
    let recovered = recoverSessionsIndexFromContent(corruptContent);
    const tmpSessions = readTmpSessionsIndexStrict();
    if (tmpSessions && tmpSessions.length > 0) {
        recovered = tmpSessions;
    }
    return recovered;
}

function createCorruptBackupPath(): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = join(HAMUNA_DIR, `sessions.json.corrupt-${stamp}`);
    if (!existsSync(base)) {
        return base;
    }

    for (let i = 1; i < 1000; i++) {
        const candidate = `${base}-${i}`;
        if (!existsSync(candidate)) {
            return candidate;
        }
    }

    throw new Error('[SessionStore] Cannot allocate a unique sessions.json corrupt backup path.');
}

// Parsed sessions.json cache, validated by file identity (mtime/ctime/size/ino)
// so writes from OTHER processes/sidecars are still observed. Every metadata
// lookup used to read + JSON.parse the whole 156KB index (~0.4–0.8ms blocking
// the sidecar event loop, 91 call sites); the stat check costs ~1µs and a
// shallow copy of the matching entries keeps callers from mutating the cache.
// In-process writes also clear it explicitly in atomicWriteSessionsFile.
type SessionsIndexReadCache = {
    mtimeMs: number;
    ctimeMs: number;
    size: number;
    ino: number;
    entries: SessionMetadata[];
};
let sessionsIndexReadCache: SessionsIndexReadCache | null = null;

function readSessionsIndexEntriesCached(): SessionMetadata[] {
    let stat: ReturnType<typeof statSync>;
    try {
        stat = statSync(SESSIONS_FILE);
    } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
            sessionsIndexReadCache = null;
            return [];
        }
        throw error;
    }

    const cache = sessionsIndexReadCache;
    if (
        cache
        && cache.mtimeMs === stat.mtimeMs
        && cache.ctimeMs === stat.ctimeMs
        && cache.size === stat.size
        && cache.ino === stat.ino
    ) {
        return cache.entries;
    }

    const entries = parseSessionsIndex(readFileSync(SESSIONS_FILE, 'utf-8'));
    sessionsIndexReadCache = {
        mtimeMs: stat.mtimeMs,
        ctimeMs: stat.ctimeMs,
        size: stat.size,
        ino: stat.ino,
        entries,
    };
    return entries;
}

function readSessionsIndexStrict(): SessionMetadata[] {
    return readSessionsIndexEntriesCached().map(entry => ({ ...entry }));
}

function backupCorruptSessionsIndex(error: CorruptSessionsIndexError): string {
    const backupPath = createCorruptBackupPath();
    try {
        renameSync(SESSIONS_FILE, backupPath);
        sessionsIndexReadCache = null;
    } catch (renameError) {
        const detail = renameError instanceof Error ? renameError.message : String(renameError);
        throw new Error(`[SessionStore] Cannot recover corrupt sessions.json (${error.message}); failed to move it aside: ${detail}`);
    }
    console.error(`[SessionStore] sessions.json was corrupt and has been moved to ${backupPath}. Cause: ${error.message}`);
    return backupPath;
}

async function readSessionsIndexForWrite(): Promise<SessionMetadata[]> {
    try {
        return readSessionsIndexStrict();
    } catch (error) {
        if (error instanceof CorruptSessionsIndexError) {
            const recovered = recoverSessionsIndexCandidates();
            const backupPath = backupCorruptSessionsIndex(error);
            await atomicWriteSessionsFile(JSON.stringify(recovered, null, 2));
            console.error(`[SessionStore] Recovered ${recovered.length} session metadata entries while repairing sessions.json. Backup: ${backupPath}`);
            return recovered;
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`[SessionStore] Failed to read sessions.json for write: ${detail}`);
    }
}

/**
 * Ensure storage directories exist
 */
function ensureStorageDir(): void {
    if (!existsSync(HAMUNA_DIR)) {
        ensureDirSync(HAMUNA_DIR);
    }
    if (!existsSync(SESSIONS_DIR)) {
        ensureDirSync(SESSIONS_DIR);
    }
    if (!existsSync(ATTACHMENTS_DIR)) {
        ensureDirSync(ATTACHMENTS_DIR);
    }
}

/**
 * Validate session ID to prevent path traversal attacks
 */
function isValidSessionId(sessionId: string): boolean {
    // Allow UUID format and session-timestamp-random format
    return /^[a-zA-Z0-9-]+$/.test(sessionId) && sessionId.length > 0 && sessionId.length < 100;
}

/**
 * Get the JSONL file path for a session
 */
function getSessionFilePath(sessionId: string): string {
    if (!isValidSessionId(sessionId)) {
        throw new Error(`[SessionStore] Invalid session ID: ${sessionId}`);
    }
    return join(SESSIONS_DIR, `${sessionId}.jsonl`);
}

/**
 * Get the legacy JSON file path (for migration)
 */
function getLegacySessionFilePath(sessionId: string): string {
    if (!isValidSessionId(sessionId)) {
        throw new Error(`[SessionStore] Invalid session ID: ${sessionId}`);
    }
    return join(SESSIONS_DIR, `${sessionId}.json`);
}

/**
 * Read messages from JSONL file with per-line error tolerance
 * Corrupted lines are skipped to prevent data loss
 */
function parseJsonlMessageLine(raw: Buffer, lineNumber: number): SessionMessage | null {
    try {
        const lineBuf = raw.length >= LEGACY_INLINE_MEDIA_LINE_MIN_CHARS
            ? stripLegacyInlineImageToolResults(raw)
            : raw;
        return JSON.parse(lineBuf.toString('utf8')) as SessionMessage;
    } catch (lineError) {
        // Skip corrupted lines but continue processing
        console.warn(`[SessionStore] Skipping corrupted line ${lineNumber}:`, lineError);
        return null;
    }
}

function readMessagesFromJsonl(filePath: string, sessionId?: string): SessionMessage[] {
    if (!existsSync(filePath)) {
        return [];
    }

    try {
        // Read as bytes: decoding a 64MB legacy session to a JS string costs
        // ~200ms on its own, and its giant lines get rewritten (stripped)
        // before decode anyway. See stripLegacyInlineImageToolResults.
        const buf = readFileSync(filePath);
        const messages: SessionMessage[] = [];
        let start = 0;
        let lineNumber = 0;
        let nonEmptyLines = 0;

        while (start < buf.length) {
            let end = buf.indexOf(0x0a, start);
            if (end < 0) end = buf.length;
            lineNumber++;
            if (end > start && !isBlankSlice(buf, start, end)) {
                nonEmptyLines++;
                const message = parseJsonlMessageLine(buf.subarray(start, end), lineNumber);
                if (message) messages.push(message);
            }
            if (end >= buf.length) break;
            start = end + 1;
        }

        // We just walked every line of the file; seeding the count spares the
        // next persist a second full-file scan (getCachedLineCount).
        if (sessionId !== undefined) lineCountCache.set(sessionId, nonEmptyLines);
        return messages;
    } catch (error) {
        console.error('[SessionStore] Failed to read JSONL file:', error);
        return [];
    }
}

const JSONL_READ_YIELD_BUDGET_MS = 8;

function yieldJsonlRead(): Promise<void> {
    return new Promise((resolve) => setImmediate(resolve));
}

/**
 * Async, event-loop-friendly sibling of `readMessagesFromJsonl`. Parsing a
 * multi-MB JSONL session is CPU-bound (~100ms for 63MB) and used to block the
 * whole sidecar event loop during `GET /sessions/:id`; yield between lines
 * once the budget is spent so concurrent requests keep flowing.
 */
const JSONL_STREAM_CHUNK_BYTES = 1024 * 1024;

export async function readMessagesFromJsonlAsync(filePath: string, sessionId?: string): Promise<SessionMessage[]> {
    if (!existsSync(filePath)) {
        return [];
    }

    let handle: Awaited<ReturnType<typeof open>> | undefined;
    try {
        // Stream the file in fixed chunks instead of reading all of it into
        // one buffer: a 66MB session JSONL used to keep both the whole-file
        // Buffer and every parsed message alive at the same time during
        // sidecar boot. Peak memory is now one chunk + the current line.
        handle = await open(filePath, 'r');
        const { size } = await handle.stat();
        const messages: SessionMessage[] = [];
        let lineNumber = 0;
        let nonEmptyLines = 0;
        let lastYieldAt = performance.now();
        let carryParts: Buffer[] = [];

        const consumeLine = async (tail: Buffer): Promise<void> => {
            let lineBuf: Buffer;
            if (carryParts.length === 0) {
                lineBuf = tail;
            } else {
                if (tail.length > 0) carryParts.push(tail);
                lineBuf = Buffer.concat(carryParts);
                carryParts = [];
            }
            lineNumber++;
            if (lineBuf.length > 0 && !isBlankSlice(lineBuf, 0, lineBuf.length)) {
                nonEmptyLines++;
                const message = parseJsonlMessageLine(lineBuf, lineNumber);
                if (message) messages.push(message);
            }
            if (performance.now() - lastYieldAt >= JSONL_READ_YIELD_BUDGET_MS) {
                await yieldJsonlRead();
                lastYieldAt = performance.now();
            }
        };

        let pos = 0;
        while (pos < size) {
            const want = Math.min(JSONL_STREAM_CHUNK_BYTES, size - pos);
            const chunk = Buffer.allocUnsafe(want);
            const { bytesRead } = await handle.read(chunk, 0, want, pos);
            if (bytesRead <= 0) break;
            pos += bytesRead;
            const view = bytesRead === want ? chunk : chunk.subarray(0, bytesRead);
            let start = 0;
            while (true) {
                const nl = view.indexOf(0x0a, start);
                if (nl < 0) {
                    if (start < view.length) carryParts.push(view.subarray(start));
                    break;
                }
                await consumeLine(view.subarray(start, nl));
                start = nl + 1;
            }
        }
        if (carryParts.length > 0) {
            await consumeLine(Buffer.alloc(0));
        }

        // Same seeding as the sync reader: this read already counted the
        // file's non-empty lines, so the next persist skips a full scan.
        if (sessionId !== undefined) lineCountCache.set(sessionId, nonEmptyLines);
        return messages;
    } catch (error) {
        console.error('[SessionStore] Failed to read JSONL file:', error);
        return [];
    } finally {
        await handle?.close().catch(() => {});
    }
}

const JSONL_TAIL_CHUNK_BYTES = 64 * 1024;
const JSONL_ID_PREFIX_BYTES = 512;
// The JSONL writer emits `{"id":...,"role":...,"content":...}`, so role is
// always in the first bytes. Only fall back to a full line parse when a legacy
// row puts its keys in another order.
const JSONL_ROLE_PREFIX_RE = /^\s*\{\s*"id"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*"role"\s*:\s*"([^"\\]*)"/;

type JsonlLineRange = { start: number; end: number };

function rangeHasNonWhitespace(buf: Buffer): boolean {
    for (let i = 0; i < buf.length; i++) {
        const c = buf[i];
        if (c !== 0x20 && c !== 0x09 && c !== 0x0d) return true;
    }
    return false;
}

async function readRangeBytes(
    handle: Awaited<ReturnType<typeof open>>,
    start: number,
    end: number,
    maxBytes = end - start,
): Promise<Buffer> {
    const length = Math.min(end - start, maxBytes);
    if (length <= 0) return Buffer.alloc(0);
    const buf = Buffer.allocUnsafe(length);
    const { bytesRead } = await handle.read(buf, 0, length, start);
    return buf.subarray(0, bytesRead);
}

async function rangeHasNonWhitespaceInFile(
    handle: Awaited<ReturnType<typeof open>>,
    start: number,
    end: number,
): Promise<boolean> {
    const head = await readRangeBytes(handle, start, end, 64);
    if (rangeHasNonWhitespace(head)) return true;
    if (end - start <= head.length) return false;
    let offset = start + head.length;
    while (offset < end) {
        const next = await readRangeBytes(handle, offset, end, JSONL_TAIL_CHUNK_BYTES);
        if (next.length === 0) break;
        if (rangeHasNonWhitespace(next)) return true;
        offset += next.length;
    }
    return false;
}

/**
 * Walk the JSONL file backwards from EOF, yielding byte ranges of non-empty
 * lines newest-first. Reads in fixed chunks so paging through a 60MB session
 * never materializes the whole file buffer.
 */
async function* iterateJsonlLinesBackward(
    handle: Awaited<ReturnType<typeof open>>,
    fileSize: number,
): AsyncGenerator<JsonlLineRange> {
    let pendingEnd = fileSize;
    let pos = fileSize;
    const chunk = Buffer.allocUnsafe(JSONL_TAIL_CHUNK_BYTES);
    while (pos > 0) {
        const chunkStart = Math.max(0, pos - JSONL_TAIL_CHUNK_BYTES);
        const length = pos - chunkStart;
        const { bytesRead } = await handle.read(chunk, 0, length, chunkStart);
        for (let i = bytesRead - 1; i >= 0; i--) {
            if (chunk[i] !== 0x0a) continue;
            const lineStart = chunkStart + i + 1;
            if (pendingEnd > lineStart && await rangeHasNonWhitespaceInFile(handle, lineStart, pendingEnd)) {
                yield { start: lineStart, end: pendingEnd };
            }
            pendingEnd = chunkStart + i;
        }
        pos = chunkStart;
    }
    if (pendingEnd > 0 && await rangeHasNonWhitespaceInFile(handle, 0, pendingEnd)) {
        yield { start: 0, end: pendingEnd };
    }
}

function extractJsonIdFromPrefix(prefix: Buffer): string | undefined {
    const head = prefix.toString('utf8');
    const match = /^\s*\{\s*"id"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(head);
    if (!match) return undefined;
    try {
        return JSON.parse(`"${match[1]}"`) as string;
    } catch {
        return undefined;
    }
}

/**
 * Tail-readable sibling of `getSessionDataAsync` for paged `GET /sessions/:id`
 * requests on an inactive session. The old path parsed the entire JSONL (a
 * 63MB legacy session costs ~230ms CPU + a full-file buffer + all message
 * objects in memory) just to keep the last page. This counts non-empty lines
 * with the streaming scanner, then reads/parses only the lines the page needs.
 *
 * `totalCount` is the non-empty line count (a corrupt line that the full
 * reader would skip is counted here); the page itself still parses via
 * `parseJsonlMessageLine`, so corrupt lines inside the page are dropped.
 */
export async function getSessionPageDataAsync(
    sessionId: string,
    page: { limit: number; before?: string },
): Promise<{
    metadata: SessionMetadata;
    messages: SessionMessage[];
    totalCount: number;
    hasMoreBefore: boolean;
} | null> {
    const limit = normalizeSessionMessagePageLimit(page.limit);
    if (limit <= 0) return null;
    const metadata = getSessionMetadata(sessionId);
    if (!metadata) return null;
    const jsonlPath = getSessionFilePath(sessionId);
    if (!existsSync(jsonlPath)) return null;

    const totalCount = await getCachedLineCount(sessionId, jsonlPath);
    const fileSize = statSync(jsonlPath).size;
    const handle = await open(jsonlPath, 'r');
    try {
        const ranges: JsonlLineRange[] = [];
        let matchedBefore = page.before === undefined;
        let hasMoreBefore = false;

        for await (const range of iterateJsonlLinesBackward(handle, fileSize)) {
            if (!matchedBefore) {
                let id = extractJsonIdFromPrefix(await readRangeBytes(handle, range.start, range.end, JSONL_ID_PREFIX_BYTES));
                if (id === undefined) {
                    const parsed = parseJsonlMessageLine(await readRangeBytes(handle, range.start, range.end), 0);
                    id = parsed?.id;
                }
                if (id === page.before) matchedBefore = true;
                continue;
            }
            if (ranges.length < limit) {
                ranges.push(range);
                continue;
            }
            hasMoreBefore = true;
            break;
        }

        if (!matchedBefore) {
            return { metadata, messages: [], totalCount, hasMoreBefore: false };
        }

        const messages: SessionMessage[] = [];
        for (let i = ranges.length - 1; i >= 0; i--) {
            const range = ranges[i];
            const parsed = parseJsonlMessageLine(await readRangeBytes(handle, range.start, range.end), i + 1);
            if (parsed) messages.push(parsed);
        }
        return { metadata, messages, totalCount, hasMoreBefore };
    } finally {
        await handle.close();
    }
}

/**
 * Tail-only sibling of getSessionDataAsync for GET /sessions/:id/since/:lastMessageId.
 * The endpoint only needs messages after a known baseline id, usually the last
 * message of a foreground tab (so 0..a few cron-appended lines at EOF). Walking
 * backwards and stopping at the baseline avoids parsing every multi-MB legacy
 * line in a 60MB session just to return two tail messages.
 */
export async function getSessionMessagesSinceAsync(
    sessionId: string,
    lastMessageId: string,
): Promise<{ metadata: SessionMetadata; baselineFound: boolean; messages: SessionMessage[] } | null> {
    const metadata = getSessionMetadata(sessionId);
    if (!metadata) return null;
    const jsonlPath = getSessionFilePath(sessionId);
    if (!existsSync(jsonlPath)) {
        // Legacy JSON (or no message file yet): rare path, keep full semantics.
        const session = await getSessionDataFromMetadataAsync(metadata);
        const idx = session.messages.findIndex(message => message.id === lastMessageId);
        if (idx === -1) return { metadata, baselineFound: false, messages: [] };
        return { metadata, baselineFound: true, messages: session.messages.slice(idx + 1) };
    }

    const handle = await open(jsonlPath, 'r');
    try {
        const { size } = await handle.stat();
        const tailRanges: JsonlLineRange[] = [];
        let baselineFound = false;
        for await (const range of iterateJsonlLinesBackward(handle, size)) {
            let id = extractJsonIdFromPrefix(await readRangeBytes(handle, range.start, range.end, JSONL_ID_PREFIX_BYTES));
            if (id === undefined) {
                const parsed = parseJsonlMessageLine(await readRangeBytes(handle, range.start, range.end), 0);
                id = parsed?.id;
            }
            if (id === lastMessageId) {
                baselineFound = true;
                break;
            }
            tailRanges.push(range);
        }
        if (!baselineFound) {
            return { metadata, baselineFound: false, messages: [] };
        }
        const messages: SessionMessage[] = [];
        for (let i = tailRanges.length - 1; i >= 0; i--) {
            const range = tailRanges[i];
            const parsed = parseJsonlMessageLine(await readRangeBytes(handle, range.start, range.end), 0);
            if (parsed) messages.push(parsed);
        }
        return { metadata, baselineFound: true, messages };
    } finally {
        await handle.close();
    }
}

/**
 * Tail-only sibling of getSessionDataAsync for session-list preview resolution
 * (index.ts normalizeSessionListPreview). The list row only needs the newest
 * visible user turn, but the full reader parsed every line — and assistant /
 * tool rows in long sessions are multi-MB (inline base64 screenshots), so a
 * generic-titled external-runtime row cost a full-transcript read per list
 * request. Walk backwards, classify role from the writer's id,role prefix so
 * non-user lines are skipped without parsing, and parse only user lines until
 * the first one that resolves to a preview.
 */
export async function getSessionLastVisibleTurnPreviewAsync(
    sessionId: string,
): Promise<{ found: boolean; preview?: string } | null> {
    const metadata = getSessionMetadata(sessionId);
    if (!metadata) return null;
    const jsonlPath = getSessionFilePath(sessionId);
    if (!existsSync(jsonlPath)) {
        // Legacy JSON / not yet materialized: keep exact full-read semantics.
        const session = await getSessionDataFromMetadataAsync(metadata);
        return resolveLastVisibleTurnPreview(session.messages);
    }
    const handle = await open(jsonlPath, 'r');
    try {
        const { size } = await handle.stat();
        for await (const range of iterateJsonlLinesBackward(handle, size)) {
            const prefix = (await readRangeBytes(handle, range.start, range.end, JSONL_ID_PREFIX_BYTES)).toString('utf8');
            const rolePrefix = JSONL_ROLE_PREFIX_RE.exec(prefix);
            if (rolePrefix && rolePrefix[1] !== 'user') continue;
            const message = parseJsonlMessageLine(await readRangeBytes(handle, range.start, range.end), 0);
            if (!message || message.role !== 'user') continue;
            const resolved = resolveLastVisibleTurnPreview([message]);
            if (resolved.found) return resolved;
        }
        return { found: false };
    } finally {
        await handle.close();
    }
}

function readMessagesFromLegacyJson(filePath: string): SessionMessage[] {
    if (!existsSync(filePath)) {
        return [];
    }

    const content = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content) as { messages?: unknown };
    return Array.isArray(data.messages)
        ? data.messages.filter((msg): msg is SessionMessage => Boolean(msg && typeof msg === 'object' && typeof (msg as { role?: unknown }).role === 'string'))
        : [];
}

const JSONL_POINT_READ_CHUNK_BYTES = 64 * 1024;

function readRangeBytesSync(fd: number, start: number, end: number, maxBytes = end - start): Buffer {
    const length = Math.min(end - start, maxBytes);
    if (length <= 0) return Buffer.alloc(0);
    const buf = Buffer.allocUnsafe(length);
    const bytesRead = readSync(fd, buf, 0, length, start);
    return buf.subarray(0, bytesRead);
}

function rangeHasNonWhitespaceSync(fd: number, start: number, end: number): boolean {
    const head = readRangeBytesSync(fd, start, end, 64);
    for (let i = 0; i < head.length; i++) {
        const c = head[i];
        if (c !== 0x20 && c !== 0x09 && c !== 0x0d) return true;
    }
    if (end - start <= head.length) return false;
    let offset = start + head.length;
    while (offset < end) {
        const next = readRangeBytesSync(fd, offset, end, JSONL_POINT_READ_CHUNK_BYTES);
        if (next.length === 0) break;
        for (let i = 0; i < next.length; i++) {
            const c = next[i];
            if (c !== 0x20 && c !== 0x09 && c !== 0x0d) return true;
        }
        offset += next.length;
    }
    return false;
}

/**
 * Walk a JSONL file from the head, yielding each non-blank line buffer, and
 * stop as soon as `visit` returns true. Reads in fixed chunks so a caller can
 * stop at the first answer without materializing the whole transcript.
 */
function scanJsonlLinesFromHeadSync(
    jsonlPath: string,
    visit: (lineBuf: Buffer, lineNumber: number) => boolean,
): void {
    let fd: number | undefined;
    try {
        fd = openSync(jsonlPath, 'r');
        const chunk = Buffer.allocUnsafe(JSONL_POINT_READ_CHUNK_BYTES);
        let carryParts: Buffer[] = [];
        let lineNumber = 0;
        let pos = 0;
        while (true) {
            const bytesRead = readSync(fd, chunk, 0, chunk.length, pos);
            if (bytesRead <= 0) break;
            pos += bytesRead;
            const view = bytesRead === chunk.length ? chunk : chunk.subarray(0, bytesRead);
            let start = 0;
            let stop = false;
            while (true) {
                const nl = view.indexOf(0x0a, start);
                if (nl < 0) {
                    // The chunk buffer is reused, so carry parts must be copied.
                    if (start < view.length) carryParts.push(Buffer.from(view.subarray(start)));
                    break;
                }
                let lineBuf = view.subarray(start, nl);
                if (carryParts.length > 0) {
                    if (lineBuf.length > 0) carryParts.push(Buffer.from(lineBuf));
                    lineBuf = Buffer.concat(carryParts);
                    carryParts = [];
                }
                lineNumber++;
                if (lineBuf.length > 0 && !isBlankSlice(lineBuf, 0, lineBuf.length) && visit(lineBuf, lineNumber)) {
                    stop = true;
                    break;
                }
                start = nl + 1;
            }
            if (stop) break;
        }
        if (carryParts.length > 0) {
            const lineBuf = Buffer.concat(carryParts);
            lineNumber++;
            if (lineBuf.length > 0 && !isBlankSlice(lineBuf, 0, lineBuf.length)) visit(lineBuf, lineNumber);
        }
    } finally {
        if (fd !== undefined) {
            try { closeSync(fd); } catch { /* ignore close failure */ }
        }
    }
}

/**
 * Walk a JSONL file from the head, parsing one line at a time, and stop at the
 * first message matching `predicate`. Unlike `readMessagesFromJsonl` this never
 * reads past the answer: a "first user message" lookup on a 60MB legacy session
 * used to read + decode the whole file and JSON.parse every line.
 */
function findFirstJsonlMessageSync(
    jsonlPath: string,
    predicate: (message: SessionMessage) => boolean,
    options?: { strictCorruptLines?: boolean },
): SessionMessage | null {
    const strictCorruptLines = options?.strictCorruptLines === true;
    let found: SessionMessage | null = null;
    try {
        scanJsonlLinesFromHeadSync(jsonlPath, (lineBuf, lineNumber) => {
            const message = strictCorruptLines
                // Visibility callers historically let JSON.parse throw on a
                // corrupt line so the caller can keep the session visible
                // instead of mistaking a damaged file for an empty draft.
                ? (JSON.parse(lineBuf.toString('utf8')) as SessionMessage)
                : parseJsonlMessageLine(lineBuf, lineNumber);
            if (message && predicate(message)) {
                found = message;
                return true;
            }
            return false;
        });
        return found;
    } catch (error) {
        if (strictCorruptLines) throw error;
        console.error('[SessionStore] Failed to scan JSONL file:', error);
        return null;
    }
}

/**
 * Walk a JSONL file backwards from EOF and stop at the newest message matching
 * `predicate`. The old "latest assistant result" fallback called
 * `getSessionData`, which read and parsed the whole transcript (tens of MB)
 * just to return the last assistant line.
 */
function findLastJsonlMessageSync(
    jsonlPath: string,
    predicate: (message: SessionMessage) => boolean,
): SessionMessage | null {
    let fd: number | undefined;
    try {
        fd = openSync(jsonlPath, 'r');
        const fileSize = fstatSync(fd).size;
        const chunk = Buffer.allocUnsafe(JSONL_POINT_READ_CHUNK_BYTES);
        const tryRange = (start: number, end: number): SessionMessage | null => {
            if (end <= start || !rangeHasNonWhitespaceSync(fd as number, start, end)) return null;
            const message = parseJsonlMessageLine(readRangeBytesSync(fd as number, start, end), 0);
            return message && predicate(message) ? message : null;
        };
        let pendingEnd = fileSize;
        let pos = fileSize;
        while (pos > 0) {
            const chunkStart = Math.max(0, pos - JSONL_POINT_READ_CHUNK_BYTES);
            const length = pos - chunkStart;
            const bytesRead = readSync(fd, chunk, 0, length, chunkStart);
            for (let i = bytesRead - 1; i >= 0; i--) {
                if (chunk[i] !== 0x0a) continue;
                const lineStart = chunkStart + i + 1;
                if (pendingEnd > lineStart) {
                    const message = tryRange(lineStart, pendingEnd);
                    if (message) return message;
                }
                pendingEnd = chunkStart + i;
            }
            pos = chunkStart;
        }
        if (pendingEnd > 0) {
            const message = tryRange(0, pendingEnd);
            if (message) return message;
        }
        return null;
    } catch (error) {
        console.error('[SessionStore] Failed to tail-scan JSONL file:', error);
        return null;
    } finally {
        if (fd !== undefined) {
            try { closeSync(fd); } catch { /* ignore close failure */ }
        }
    }
}

/**
 * First user message content for a session, read from the head of the JSONL
 * instead of loading the whole transcript. The three inbox label helpers
 * (watch / admin / reply-deliver) each used `getSessionData` for this.
 */
export function getFirstUserMessageContent(sessionId: string): string {
    if (!getSessionMetadata(sessionId)) return '';
    const jsonlPath = getSessionFilePath(sessionId);
    if (existsSync(jsonlPath)) {
        return findFirstJsonlMessageSync(jsonlPath, message => message.role === 'user')?.content ?? '';
    }
    return readMessagesFromLegacyJson(getLegacySessionFilePath(sessionId))
        .find(message => message.role === 'user')?.content ?? '';
}

/**
 * Last assistant message (by position in the transcript) for a session, read
 * from the tail of the JSONL instead of loading the whole transcript. Callers
 * feed the returned message to `getLatestAssistantResultFromMessages`, which
 * only ever inspects the newest assistant message.
 */
export function getLatestAssistantMessage(sessionId: string): SessionMessage | null {
    if (!getSessionMetadata(sessionId)) return null;
    const jsonlPath = getSessionFilePath(sessionId);
    if (existsSync(jsonlPath)) {
        return findLastJsonlMessageSync(jsonlPath, message => message.role === 'assistant');
    }
    const legacy = readMessagesFromLegacyJson(getLegacySessionFilePath(sessionId));
    for (let i = legacy.length - 1; i >= 0; i--) {
        if (legacy[i].role === 'assistant') return legacy[i];
    }
    return null;
}

/**
 * Message ids for a session in transcript order, without JSON.parsing the
 * multi-MB content lines. A typical line starts with {"id":"..."}, so the id is
 * read from a 512-byte prefix; lines whose id sits elsewhere fall back to a
 * full parse. Used by the external-runtime restore check, which only compares
 * disk ids against the in-memory transcript and used to call getSessionData
 * (full synchronous read + parse of every line).
 */
export function getSessionMessageIds(sessionId: string): string[] {
    if (!getSessionMetadata(sessionId)) return [];
    const jsonlPath = getSessionFilePath(sessionId);
    if (!existsSync(jsonlPath)) {
        const legacyPath = getLegacySessionFilePath(sessionId);
        return existsSync(legacyPath) ? migrateToJsonl(sessionId).map(message => message.id) : [];
    }
    const ids: string[] = [];
    try {
        scanJsonlLinesFromHeadSync(jsonlPath, (lineBuf, lineNumber) => {
            const prefixId = extractJsonIdFromPrefix(lineBuf.subarray(0, JSONL_ID_PREFIX_BYTES));
            if (prefixId !== undefined) {
                ids.push(prefixId);
                return false;
            }
            const message = parseJsonlMessageLine(lineBuf, lineNumber);
            if (message?.id) ids.push(message.id);
            return false;
        });
    } catch (error) {
        console.error('[SessionStore] Failed to scan JSONL message ids:', error);
    }
    return ids;
}

export function sessionHasUserMessages(sessionId: string): boolean {
    const jsonlPath = getSessionFilePath(sessionId);
    if (
        existsSync(jsonlPath)
        && findFirstJsonlMessageSync(jsonlPath, message => message.role === 'user', { strictCorruptLines: true }) !== null
    ) {
        return true;
    }

    const legacyPath = getLegacySessionFilePath(sessionId);
    return readMessagesFromLegacyJson(legacyPath).some(msg => msg.role === 'user');
}

function hasPositiveNumber(value: unknown): boolean {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function statsShowActivity(stats: SessionMetadata['stats'] | undefined): boolean {
    return hasPositiveNumber(stats?.messageCount)
        || hasPositiveNumber(stats?.totalInputTokens)
        || hasPositiveNumber(stats?.totalOutputTokens)
        || hasPositiveNumber(stats?.totalCacheReadTokens)
        || hasPositiveNumber(stats?.totalCacheCreationTokens);
}

function isManagedCodexRuntimeBackedBirth(session: SessionMetadata): boolean {
    const identity = session.providerExecutionIdentity;
    return Boolean(
        identity?.kind === 'runtime-backed-provider'
        && identity.providerId === CODEX_SUBSCRIPTION_PROVIDER_ID
        && identity.runtime === 'codex'
        && identity.runtimeSource === 'managed-provider'
    ) || (
        session.runtime === 'codex'
        && session.runtimeSource === 'managed-provider'
        && session.providerId === CODEX_SUBSCRIPTION_PROVIDER_ID
    );
}

function isDesktopOrUnknownOrigin(session: SessionMetadata): boolean {
    const kind = session.origin?.kind;
    if (kind && kind !== 'desktop' && kind !== 'unknown') {
        return false;
    }
    if (session.source && session.source !== 'desktop') {
        return false;
    }
    return true;
}

export function isLegacyPreQueryManagedCodexDraft(session: SessionMetadata): boolean {
    if (session.materializationState === 'prepared') return false;
    if (!isManagedCodexRuntimeBackedBirth(session)) return false;
    if (!isDesktopOrUnknownOrigin(session)) return false;
    if (session.favorite === true) return false;
    if (session.cronTaskId) return false;
    if (session.title !== 'New Chat') return false;
    if (session.titleSource === 'user') return false;
    if (session.lastMessagePreview) return false;
    if (session.lastContextUsage) return false;
    if (session.runtimeUsageTotals) return false;
    if (statsShowActivity(session.stats)) return false;
    try {
        return !sessionHasUserMessages(session.id);
    } catch {
        return false;
    }
}

export function isHistoryVisibleSession(session: SessionMetadata): boolean {
    return session.materializationState !== 'prepared'
        && !isSystemMaintenanceSession(session)
        && !isLegacyPreQueryManagedCodexDraft(session);
}

/**
 * Migrate legacy JSON file to JSONL format
 * Handles interrupted migrations (both files exist) gracefully
 */
function migrateToJsonl(sessionId: string): SessionMessage[] {
    const legacyPath = getLegacySessionFilePath(sessionId);
    const jsonlPath = getSessionFilePath(sessionId);

    // Handle interrupted migration: if both files exist, prefer JSONL and cleanup legacy
    if (existsSync(jsonlPath) && existsSync(legacyPath)) {
        console.log(`[SessionStore] Cleaning up interrupted migration: ${sessionId}`);
        try {
            unlinkSync(legacyPath);
        } catch (e) {
            console.warn('[SessionStore] Failed to cleanup legacy file:', e);
        }
        return readMessagesFromJsonl(jsonlPath, sessionId);
    }

    if (!existsSync(legacyPath)) {
        return [];
    }

    try {
        // Read legacy JSON
        const content = readFileSync(legacyPath, 'utf-8');
        const data = JSON.parse(content) as { messages: SessionMessage[] };
        const messages = data.messages ?? [];

        if (messages.length > 0) {
            // Write to JSONL format
            const jsonlContent = messages.map(msg => JSON.stringify(msg)).join('\n') + '\n';
            writeFileSync(jsonlPath, jsonlContent, 'utf-8');
            console.log(`[SessionStore] Migrated ${messages.length} messages to JSONL: ${sessionId}`);
        }

        // Remove legacy file
        unlinkSync(legacyPath);
        console.log(`[SessionStore] Removed legacy JSON file: ${sessionId}`);

        return messages;
    } catch (error) {
        console.error('[SessionStore] Migration failed:', error);
        return [];
    }
}

/**
 * Read all session metadata
 */
/**
 * Cache entries are shared/read-only: callers must copy before mutating any
 * field (including nested ones like forkFrom / origin).
 */
function readSessionsIndexResilientEntries(): SessionMetadata[] {
    ensureStorageDir();

    try {
        return readSessionsIndexEntriesCached();
    } catch (error) {
        if (error instanceof CorruptSessionsIndexError) {
            const recovered = recoverSessionsIndexCandidates();
            console.error(`[SessionStore] sessions.json is corrupt; returning ${recovered.length} recoverable session metadata entries. Next metadata write will move the corrupt file aside and rewrite a repaired index. Cause: ${error.message}`);
            return recovered;
        }
        console.error('[SessionStore] Failed to read sessions.json:', error);
        return [];
    }
}

export function getAllSessionMetadata(): SessionMetadata[] {
    return readSessionsIndexResilientEntries().map(entry => ({ ...entry }));
}

/**
 * Get sessions for a specific agent directory
 */
export function getSessionsByAgentDir(agentDir: string): SessionMetadata[] {
    const all = getAllSessionMetadata();
    return all
        // #320 family: session agentDir and the caller's path come from
        // different stores (sessions.json vs projects.json/config) — on
        // Windows they disagree on separators/drive case, so raw === drops
        // every session. Compare on the canonical identity.
        .filter(s => workspacePathsEqual(s.agentDir, agentDir))
        .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
}

/**
 * Get session metadata by ID
 */
export function getSessionMetadata(sessionId: string): SessionMetadata | null {
    const found = readSessionsIndexResilientEntries().find(s => s.id === sessionId);
    return found ? { ...found } : null;
}

export function getPersistedSessionOrigin(sessionId: string): SessionOrigin | undefined {
    return normalizeSessionOrigin(getSessionMetadata(sessionId)?.origin);
}

export type EnsureRegisteredAgentSessionOriginResult =
    | { success: true; metadataExists: boolean; adoptedLegacyOrigin?: boolean }
    | { success: false; error: string };

/**
 * Bind a delivery Session to one exact Registered Agent identity.
 *
 * Existing context-free registered-agent origins are upgraded in place for
 * compatibility. Any other existing origin is an authority conflict and is
 * rejected. Missing metadata is safe: the caller must pass the same exact
 * origin as the birth origin when it materializes the Session.
 */
export async function ensureRegisteredAgentSessionOrigin(
    sessionId: string,
    expected: RegisteredAgentSessionOrigin,
): Promise<EnsureRegisteredAgentSessionOriginResult> {
    ensureStorageDir();
    return withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();
        const index = all.findIndex(session => session.id === sessionId);
        if (index < 0) {
            return { success: true, metadataExists: false };
        }

        const current = all[index];
        const normalized = normalizeSessionOrigin(current.origin);
        if (normalized) {
            const matches = normalized.kind === 'registered-agent'
                && normalized.surface === 'space_issue_delivery'
                && normalized.context.spaceId === expected.context.spaceId
                && normalized.context.registeredAgentId === expected.context.registeredAgentId;
            return matches
                ? { success: true, metadataExists: true }
                : {
                    success: false,
                    error: 'SESSION_ORIGIN_CONFLICT: This Session is already bound to a different origin.',
                };
        }

        const raw = current.origin as {
            kind?: unknown;
            surface?: unknown;
            context?: unknown;
        } | undefined;
        const isLegacyContextFreeRegisteredOrigin = raw?.kind === 'registered-agent'
            && raw.surface === 'space_issue_delivery'
            && !Object.prototype.hasOwnProperty.call(raw, 'context');
        if (isLegacyContextFreeRegisteredOrigin) {
            all[index] = { ...current, origin: expected };
            await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
            return {
                success: true,
                metadataExists: true,
                ...(isLegacyContextFreeRegisteredOrigin ? { adoptedLegacyOrigin: true } : {}),
            };
        }

        return {
            success: false,
            error: 'SESSION_ORIGIN_CONFLICT: This Session is already bound to a different origin.',
        };
    });
}

/**
 * Save session metadata (create or update)
 */
export async function saveSessionMetadata(session: SessionMetadata): Promise<void> {
    ensureStorageDir();

    await withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();

        const index = all.findIndex(s => s.id === session.id);

        if (index >= 0) {
            all[index] = session;
        } else {
            all.push(session);
        }

        try {
            await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
        } catch (error) {
            console.error('[SessionStore] Failed to write sessions.json:', error);
            throw error;
        }
    });
}

/**
 * Delete session metadata and data.
 *
 * `precondition`, when provided, is evaluated inside the sessions lock against
 * the current metadata row before any files or index entries are removed.
 */
export async function deleteSession(
    sessionId: string,
    precondition?: (current: SessionMetadata) => boolean,
): Promise<boolean> {
    ensureStorageDir();

    // Lock order matches saveSessionMessages: per-session file lock OUTER,
    // sessions lock INNER. Taking the file lock here serializes the delete
    // against an in-flight append from another writer of the same session
    // (cross-tab cron, background completion) — previously the unlink could
    // interleave with an append and leave either a half-deleted file or a
    // just-recreated one.
    return withSessionFileLock(sessionId, async () => withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();
        const index = all.findIndex(s => s.id === sessionId);

        if (index < 0) {
            return false; // Not found
        }
        if (precondition && !precondition(all[index])) {
            return false;
        }

        const filtered = all.filter(s => s.id !== sessionId);

        try {
            // Remove the data files FIRST, then the index entry. If we crash
            // between the two steps, the failure mode is "entry present, file
            // gone" — a visible empty session the user can still see and delete
            // again. The previous order (entry first) left "entry gone, file
            // present": an invisible orphan that no UI can reach (issue #336).
            const jsonlFile = getSessionFilePath(sessionId);
            const legacyFile = getLegacySessionFilePath(sessionId);

            if (existsSync(jsonlFile)) {
                unlinkSync(jsonlFile);
            }
            if (existsSync(legacyFile)) {
                unlinkSync(legacyFile);
            }

            // Clear line count cache
            clearLineCountCache(sessionId);

            await atomicWriteSessionsFile(JSON.stringify(filtered, null, 2));

            return true;
        } catch (error) {
            console.error('[SessionStore] Failed to delete session:', error);
            return false;
        }
    }));
}

/**
 * Get full session data including messages
 */
export function getSessionData(sessionId: string): SessionData | null {
    const metadata = getSessionMetadata(sessionId);
    if (!metadata) {
        return null;
    }

    return getSessionDataFromMetadata(metadata);
}

/**
 * Get full session data when the caller already owns the authoritative
 * metadata row. Bulk readers must use this path instead of looking the same
 * row up in sessions.json again for every session.
 */
export function getSessionDataFromMetadata(metadata: SessionMetadata): SessionData {
    const sessionId = metadata.id;

    const jsonlPath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    let messages: SessionMessage[] = [];

    // Check for JSONL file first
    if (existsSync(jsonlPath)) {
        messages = readMessagesFromJsonl(jsonlPath, sessionId);
    }
    // Check for legacy JSON file and migrate
    else if (existsSync(legacyPath)) {
        messages = migrateToJsonl(sessionId);
    }

    return {
        ...metadata,
        messages,
    };
}

/** Async sibling of `getSessionData` — see `readMessagesFromJsonlAsync`. */
export async function getSessionDataAsync(sessionId: string): Promise<SessionData | null> {
    const metadata = getSessionMetadata(sessionId);
    if (!metadata) {
        return null;
    }
    return getSessionDataFromMetadataAsync(metadata);
}

/** Async sibling of `getSessionDataFromMetadata` — see `readMessagesFromJsonlAsync`. */
export async function getSessionDataFromMetadataAsync(metadata: SessionMetadata): Promise<SessionData> {
    const sessionId = metadata.id;
    const jsonlPath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    let messages: SessionMessage[] = [];
    if (existsSync(jsonlPath)) {
        messages = await readMessagesFromJsonlAsync(jsonlPath, sessionId);
    } else if (existsSync(legacyPath)) {
        messages = migrateToJsonl(sessionId);
    }

    return {
        ...metadata,
        messages,
    };
}

/**
 * Fold every in-range row of a session's JSONL into a global-usage scan
 * WITHOUT materializing the (often multi-MB) `content` blobs — see
 * `utils/usage-stats.ts#foldUsageStatsRow`. Equivalent to
 * `aggregateGlobalUsageStats([getSessionDataFromMetadata(metadata)], cutoff)`
 * for the one session, but reads ~0.1% of the bytes as JSON.
 */
export function foldGlobalUsageStatsFromMetadata(
    scan: ReturnType<typeof createGlobalUsageSessionScan>,
    metadata: SessionMetadata,
): void {
    const sessionId = metadata.id;
    const jsonlPath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    scan.begin();
    if (existsSync(jsonlPath)) {
        try {
            const buf = readFileSync(jsonlPath);
            let start = 0;
            while (start < buf.length) {
                let end = buf.indexOf(0x0a, start);
                if (end < 0) end = buf.length;
                if (end > start && !isBlankSlice(buf, start, end)) {
                    foldUsageStatsRow(scan, buf, start, end, metadata.origin, metadata.providerId);
                }
                start = end + 1;
            }
        } catch (error) {
            console.error('[SessionStore] Failed to scan JSONL for global stats:', error);
        }
    } else if (existsSync(legacyPath)) {
        // Legacy JSON sessions are migrated lazily; reuse the normal reader so
        // the same stats are produced as the old aggregate path did.
        for (const message of migrateToJsonl(sessionId)) {
            const buf = Buffer.from(JSON.stringify(message), 'utf8');
            foldUsageStatsRow(scan, buf, 0, buf.length, metadata.origin, metadata.providerId);
        }
    }
    scan.end();
}

/**
 * Async sibling of `foldGlobalUsageStatsFromMetadata`: reads one session JSONL
 * without blocking the event loop on a 66MB file (~50ms sync read + fold) and
 * yields between lines once the budget is spent. Same scan output — `/api/global-stats`
 * used to stall the whole sidecar for ~120-370ms while aggregating every session.
 */
export async function foldGlobalUsageStatsFromMetadataAsync(
    scan: ReturnType<typeof createGlobalUsageSessionScan>,
    metadata: SessionMetadata,
): Promise<void> {
    const sessionId = metadata.id;
    const jsonlPath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    scan.begin();
    if (existsSync(jsonlPath)) {
        try {
            await forEachJsonlRowInFileAsync(jsonlPath, (buf, start, end) => {
                foldUsageStatsRow(scan, buf, start, end, metadata.origin, metadata.providerId);
            });
        } catch (error) {
            console.error('[SessionStore] Failed to scan JSONL for global stats:', error);
        }
    } else if (existsSync(legacyPath)) {
        for (const message of migrateToJsonl(sessionId)) {
            const buf = Buffer.from(JSON.stringify(message), 'utf8');
            foldUsageStatsRow(scan, buf, 0, buf.length, metadata.origin, metadata.providerId);
        }
    }
    scan.end();
}

/**
 * Feed every non-blank JSONL row of `jsonlPath` to `onRow` while yielding to
 * the event loop once the read budget is spent, so a 66MB transcript never
 * blocks the sidecar. Streams in chunks — see the body comment for memory.
 */
async function forEachJsonlRowInFileAsync(
    jsonlPath: string,
    onRow: (buf: Buffer, start: number, end: number) => void,
): Promise<void> {
    // Stream in 1MB chunks instead of holding the whole file: a 66MB session
    // JSONL otherwise spikes RSS by 66MB for every `/api/global-stats` or
    // `/sessions/:id/stats` request just to fold ~20 tiny tail fields. Peak is
    // now one chunk plus the current line. Handlers receive a line-local
    // buffer (`start=0`) so their relative offsets still work.
    const handle = await open(jsonlPath, 'r');
    try {
        const { size } = await handle.stat();
        const chunk = Buffer.allocUnsafe(JSONL_STREAM_CHUNK_BYTES);
        let pos = 0;
        let carryParts: Buffer[] = [];
        let lastYieldAt = performance.now();

        const emitLine = (tail: Buffer): void => {
            let lineBuf: Buffer;
            if (carryParts.length === 0) {
                lineBuf = tail;
            } else {
                if (tail.length > 0) carryParts.push(Buffer.from(tail));
                lineBuf = Buffer.concat(carryParts);
                carryParts = [];
            }
            if (lineBuf.length > 0 && !isBlankSlice(lineBuf, 0, lineBuf.length)) {
                onRow(lineBuf, 0, lineBuf.length);
            }
        };

        while (pos < size) {
            const want = Math.min(JSONL_STREAM_CHUNK_BYTES, size - pos);
            const { bytesRead } = await handle.read(chunk, 0, want, pos);
            if (bytesRead <= 0) break;
            pos += bytesRead;
            const view = bytesRead === want ? chunk : chunk.subarray(0, bytesRead);
            let start = 0;
            while (true) {
                const nl = view.indexOf(0x0a, start);
                if (nl < 0) {
                    // Copy: `chunk` is reused by the next read, so a view
                    // would be overwritten under a multi-chunk line.
                    if (start < view.length) carryParts.push(Buffer.from(view.subarray(start)));
                    break;
                }
                emitLine(view.subarray(start, nl));
                start = nl + 1;
                if (performance.now() - lastYieldAt >= JSONL_READ_YIELD_BUDGET_MS) {
                    await yieldJsonlRead();
                    lastYieldAt = performance.now();
                }
            }
        }
        if (carryParts.length > 0) emitLine(Buffer.alloc(0));
    } finally {
        await handle.close().catch(() => {});
    }
}

/**
 * Scan sibling of getSessionDataAsync for GET /sessions/:id/stats: folds the
 * session's JSONL rows into a detailed-usage scan without decoding multi-MB
 * assistant content (see usage-stats#foldSessionDetailedStatsRow). Same output
 * as buildSessionDetailedUsageStats(getSessionData).
 */
export async function foldSessionDetailedStatsFromMetadataAsync(
    scan: ReturnType<typeof createSessionDetailedUsageScan>,
    metadata: SessionMetadata,
): Promise<void> {
    const sessionId = metadata.id;
    const jsonlPath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    if (existsSync(jsonlPath)) {
        try {
            await forEachJsonlRowInFileAsync(jsonlPath, (buf, start, end) => {
                foldSessionDetailedStatsRow(scan, buf, start, end);
            });
        } catch (error) {
            console.error('[SessionStore] Failed to scan JSONL for session stats:', error);
        }
    } else if (existsSync(legacyPath)) {
        for (const message of migrateToJsonl(sessionId)) {
            const buf = Buffer.from(JSON.stringify(message), 'utf8');
            foldSessionDetailedStatsRow(scan, buf, 0, buf.length);
        }
    }
}

function isBlankSlice(buf: Buffer, start: number, end: number): boolean {
    for (let i = start; i < end; i++) {
        const c = buf[i];
        if (c !== 0x20 && c !== 0x09 && c !== 0x0d) return false;
    }
    return true;
}

/**
 * Calculate session statistics from messages
 */
export function calculateSessionStats(messages: SessionMessage[]): SessionStats {
    let messageCount = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCacheReadTokens = 0;
    let totalCacheCreationTokens = 0;

    for (const msg of messages) {
        if (msg.role === 'user') {
            messageCount++;
        } else if (msg.role === 'assistant' && msg.usage) {
            totalInputTokens += msg.usage.inputTokens ?? 0;
            totalOutputTokens += msg.usage.outputTokens ?? 0;
            totalCacheReadTokens += msg.usage.cacheReadTokens ?? 0;
            totalCacheCreationTokens += msg.usage.cacheCreationTokens ?? 0;
        }
    }

    return {
        messageCount,
        totalInputTokens,
        totalOutputTokens,
        totalCacheReadTokens: totalCacheReadTokens || undefined,
        totalCacheCreationTokens: totalCacheCreationTokens || undefined,
    };
}

/**
 * Append a single message to session (O(1) operation).
 * Serialized against `saveSessionMessages` and `rewindMessages` via the
 * per-session JSONL lock (Pattern 5 §5.3.3).
 */
export async function appendSessionMessage(sessionId: string, message: SessionMessage): Promise<void> {
    ensureStorageDir();

    const filePath = getSessionFilePath(sessionId);

    try {
        await withSessionFileLock(sessionId, async () => {
            // Index⟺data invariant (issue #336) — same would-create refusal as
            // saveSessionMessages: never mint a JSONL for an unindexed session.
            if (!existsSync(filePath) && !getSessionMetadata(sessionId)) {
                console.warn(`[SessionStore] REFUSING to create JSONL for unindexed session ${sessionId} (appendSessionMessage): no sessions.json entry.`);
                return;
            }
            const line = JSON.stringify(message) + '\n';
            const start = nowMs();
            // Async write: a single assistant message can carry multi-MB
            // inline media, and appendFileSync blocked the sidecar event loop
            // for the whole disk write (25ms+ measured on an 8.9MB line).
            await appendFile(filePath, line, 'utf-8');
            emitPerfTrace({
                trace: 'storage_io',
                phase: 'session_jsonl_append',
                sessionId,
                durationMs: elapsedMs(start),
                sizeBytes: Buffer.byteLength(line, 'utf-8'),
                count: 1,
                status: 'ok',
            });
        });
    } catch (error) {
        console.error('[SessionStore] Failed to append message:', error);
    }
}

/**
 * Save session messages using incremental append.
 * Only appends new messages and updates stats incrementally for performance.
 *
 * The stats update is performed inside withSessionsLock to prevent TOCTOU races
 * where another process could modify sessions.json between our read and write.
 */
/**
 * Persist the cumulative message array for a session.
 *
 * `opts.allowShrink` (default true) gates the rewind/retry shrink-rewrite: when
 * `messages.length < existingCount` the file is rewritten to the shorter array
 * (deleting the tail). That is correct for an INTENTIONAL truncation (builtin
 * rewind, external retry) but catastrophic if a caller ever passes a partial /
 * truncated array (e.g. a failed cold-load). Append-only callers MUST pass
 * `allowShrink: false` so a spurious short array refuses to delete on-disk data
 * instead of silently nuking it.
 */
export type SaveSessionMessagesResult =
    | { ok: true; action: 'appended' | 'rewritten' | 'noop'; count: number; totalCount: number }
    | { ok: false; reason: 'unindexed-create-refused'; count: number }
    | { ok: false; reason: 'shrink-refused'; count: number; existingCount: number }
    | { ok: false; reason: 'write-error'; count: number; error: string };

export type SaveSessionMessagesMetaPatch = Partial<Pick<SessionMetadata,
    | 'title'
    | 'lastActiveAt'
    | 'sdkSessionId'
    | 'unifiedSession'
    | 'stats'
    | 'cronTaskId'
    | 'source'
    | 'origin'
    | 'favorite'
    | 'lastMessagePreview'
    | 'titleSource'
    | 'titleGenAttempts'
    | 'runtime'
    | 'runtimeSource'
    | 'runtimeSessionId'
    | 'runtimeUsageTotals'
    | 'lastContextUsage'
    | 'model'
    | 'reasoningEffort'
    | 'permissionMode'
    | 'mcpEnabledServers'
    | 'enabledPluginIds'
    | 'enabledOfficialToolIds'
    | 'providerId'
    | 'providerRoute'
    | 'providerExecutionIdentity'
    | 'providerRouteRepairedAt'
    | 'providerEnvJson'
    | 'configSnapshotAt'
    | 'materializationState'
    | 'materializationSourceSessionId'
    | 'pendingContinueAfterAbort'
>>;

export async function saveSessionMessages(
    sessionId: string,
    messages: SessionMessage[],
    opts?: {
        allowShrink?: boolean;
        /**
         * Session-level metadata (lastMessagePreview / lastActiveAt / runtime usage)
         * committed inside the SAME sessions.json read-modify-write as the message
         * stats. Persisting transcript and then calling updateSessionMetadata forced a
         * second full parse + pretty-print + tmp-write + rename of sessions.json on
         * every turn (100ms+ under disk stall), and a crash between the two left the
         * preview/recency stale relative to the JSONL it describes.
         */
        metadataPatch?: SaveSessionMessagesMetaPatch;
    },
): Promise<SaveSessionMessagesResult> {
    const allowShrink = opts?.allowShrink ?? true;
    const metadataPatch = opts?.metadataPatch;
    ensureStorageDir();

    const filePath = getSessionFilePath(sessionId);
    const legacyPath = getLegacySessionFilePath(sessionId);

    try {
        // Pattern 5: serialize JSONL append/rewrite against any other writer of the
        // same session (cross-tab cron, background completion). Lock hold time is
        // ~1ms per call (single append + sessions.json stats update).
        return await withSessionFileLock(sessionId, async () => {
            // Index⟺data invariant (issue #336): never CREATE a JSONL for a session
            // that has no sessions.json entry. The one real-world producer of that
            // state is deleteSession() racing a live sidecar: the delete removes the
            // entry + unlinks the file, then the owner sidecar's next persist (e.g.
            // resetSession's "persist before clearing") sees existsSync=false →
            // existingCount=0 → re-appends its ENTIRE in-memory array, resurrecting
            // the full file as an invisible orphan (entry gone, data present — the
            // user's session has vanished from every list while 10MB sit on disk).
            // Refusing the would-create write makes deletion final and stops any
            // current or future caller from minting orphans. Appends to an EXISTING
            // unindexed file are still allowed below (legacy orphans keep their data).
            const fileAlreadyExists = existsSync(filePath) || existsSync(legacyPath);
            if (!fileAlreadyExists && !getSessionMetadata(sessionId)) {
                // Include the call stack: this refusal converts a future
                // "caller forgot to register metadata first" ordering bug from
                // an orphan file into a silently dropped first message — the
                // stack is the only way to identify that caller from the log.
                console.warn(`[SessionStore] REFUSING to create JSONL for unindexed session ${sessionId} (${messages.length} in-memory messages): no sessions.json entry (deleted or never registered). Callers must persist metadata BEFORE messages.\n${new Error().stack}`);
                return { ok: false, reason: 'unindexed-create-refused', count: messages.length };
            }

            // Get existing message count (use cached line count for performance)
            let existingCount = 0;

            if (existsSync(filePath)) {
                existingCount = await getCachedLineCount(sessionId, filePath);
            } else if (existsSync(legacyPath)) {
                // Migrate first, then get count from new file
                migrateToJsonl(sessionId);
                existingCount = await getCachedLineCount(sessionId, filePath);
            }

            // Detect shrink: in-memory messages are fewer than what's on disk.
            // Only an INTENTIONAL truncation (rewind / retry) may rewrite the file
            // to the shorter state. An append-only caller seeing this means its
            // in-memory array is partial (failed/truncated load) — rewriting would
            // delete the on-disk tail, so we refuse and keep the durable copy.
            if (messages.length < existingCount) {
                if (!allowShrink) {
                    console.error(`[SessionStore] REFUSING shrink-rewrite for session ${sessionId}: in-memory ${messages.length} < on-disk ${existingCount} but allowShrink=false (likely a partial/failed load). Keeping the on-disk file intact, skipping write.`);
                    return { ok: false, reason: 'shrink-refused', count: messages.length, existingCount };
                }
                console.log(`[SessionStore] Intentional truncation: messages.length=${messages.length} < existingCount=${existingCount}, rewriting JSONL for session ${sessionId}`);
                const fullContent = messages.map(msg => JSON.stringify(msg)).join('\n') + (messages.length > 0 ? '\n' : '');
                const rewriteStart = nowMs();
                await writeFile(filePath, fullContent, 'utf-8');
                emitPerfTrace({
                    trace: 'storage_io',
                    phase: 'session_jsonl_rewrite',
                    sessionId,
                    durationMs: elapsedMs(rewriteStart),
                    sizeBytes: Buffer.byteLength(fullContent, 'utf-8'),
                    count: messages.length,
                    status: 'ok',
                });
                lineCountCache.set(sessionId, messages.length);

                // Recalculate full stats after rewrite
                const fullStats = calculateSessionStats(messages);
                await withSessionsLock(async () => {
                    const all = await readSessionsIndexForWrite();
                    const index = all.findIndex(s => s.id === sessionId);
                    if (index < 0) return;
                    const session = all[index];
                    const patched = metadataPatch
                        ? mergeSessionMetadataPatch(session, metadataPatch)
                        : session;
                    all[index] = { ...patched, stats: fullStats };
                    await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
                });
                return { ok: true, action: 'rewritten', count: messages.length, totalCount: messages.length };
            }

            // Only append new messages
            const newMessages = messages.slice(existingCount);

            if (newMessages.length > 0) {
                // Append to JSONL file under the per-session lock acquired above.
                const linesToAppend = newMessages.map(msg => JSON.stringify(msg)).join('\n') + '\n';
                const appendStart = nowMs();
                await appendFile(filePath, linesToAppend, 'utf-8');
                emitPerfTrace({
                    trace: 'storage_io',
                    phase: 'session_jsonl_append',
                    sessionId,
                    durationMs: elapsedMs(appendStart),
                    sizeBytes: Buffer.byteLength(linesToAppend, 'utf-8'),
                    count: newMessages.length,
                    status: 'ok',
                });
                incrementLineCount(sessionId, newMessages.length);
                console.log(`[SessionStore] Appended ${newMessages.length} new messages (total: ${messages.length})`);

                // Update stats in sessions.json atomically (read + calculate + write under lock)
                const incrementalStats = calculateSessionStats(newMessages);
                await withSessionsLock(async () => {
                    // Read metadata inside the lock to prevent TOCTOU race
                    const all = await readSessionsIndexForWrite();
                    const index = all.findIndex(s => s.id === sessionId);
                    if (index < 0) {
                        // Appended to an EXISTING file whose index entry is gone
                        // (legacy orphan / deleted mid-append). Data is preserved but
                        // invisible to every session list — say so instead of silently
                        // diverging (issue #336 family).
                        console.warn(`[SessionStore] appended ${newMessages.length} message(s) to unindexed session ${sessionId} — sessions.json has no entry; stats not updated`);
                        return;
                    }
                    const session = all[index];

                    const existingStats = session.stats ?? {
                        messageCount: 0,
                        totalInputTokens: 0,
                        totalOutputTokens: 0,
                    };
                    const updatedStats: SessionStats = {
                        messageCount: existingStats.messageCount + incrementalStats.messageCount,
                        totalInputTokens: existingStats.totalInputTokens + incrementalStats.totalInputTokens,
                        totalOutputTokens: existingStats.totalOutputTokens + incrementalStats.totalOutputTokens,
                        totalCacheReadTokens: ((existingStats.totalCacheReadTokens ?? 0) + (incrementalStats.totalCacheReadTokens ?? 0)) || undefined,
                        totalCacheCreationTokens: ((existingStats.totalCacheCreationTokens ?? 0) + (incrementalStats.totalCacheCreationTokens ?? 0)) || undefined,
                    };

                    // Write directly (we already hold the lock — don't call saveSessionMetadata which would deadlock)
                    if (index >= 0) {
                        const patched = metadataPatch
                            ? mergeSessionMetadataPatch(session, metadataPatch)
                            : session;
                        all[index] = { ...patched, stats: updatedStats };
                        await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
                    }
                });
                return { ok: true, action: 'appended', count: newMessages.length, totalCount: messages.length };
            }

            if (metadataPatch) {
                await withSessionsLock(async () => {
                    const all = await readSessionsIndexForWrite();
                    const index = all.findIndex(s => s.id === sessionId);
                    if (index < 0) return;
                    all[index] = mergeSessionMetadataPatch(all[index], metadataPatch);
                    await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
                });
            }
            return { ok: true, action: 'noop', count: 0, totalCount: messages.length };
        });
    } catch (error) {
        console.error('[SessionStore] Failed to save session messages:', error);
        return {
            ok: false,
            reason: 'write-error',
            count: messages.length,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

/**
 * Update session metadata.
 *
 * Writable keys include config-snapshot fields (v0.1.69) so the PATCH
 * /sessions/:id endpoint can persist model / permissionMode / MCP / provider
 * onto an existing session without replaying the full SessionMetadata blob.
 */
function mergeSessionMetadataPatch(session: SessionMetadata, patch: SaveSessionMessagesMetaPatch): SessionMetadata {
    const normalized = { ...patch };
    if (normalized.lastActiveAt !== undefined) {
        normalized.lastActiveAt = monotonicLastActiveAt(session.lastActiveAt, normalized.lastActiveAt);
    }
    return { ...session, ...normalized };
}

function monotonicLastActiveAt(current: string, incoming: string): string {
    const incomingMs = Date.parse(incoming);
    const currentMs = Date.parse(current);
    const incomingIsCanonical = Number.isFinite(incomingMs)
        && new Date(incomingMs).toISOString() === incoming;
    if (!incomingIsCanonical || (Number.isFinite(currentMs) && incomingMs < currentMs)) {
        return current;
    }
    return incoming;
}

export async function updateSessionMetadata(
    sessionId: string,
    updates: SaveSessionMessagesMetaPatch,
    /**
     * Optional compare-and-set guard evaluated INSIDE the lock against the
     * freshly-read current metadata. When it returns false the write is skipped
     * and this returns null. This closes a check-then-write TOCTOU that a
     * caller cannot close on its own: reading metadata, deciding, then calling
     * this leaves a window where a concurrent writer can change the very field
     * the decision was based on. Auto-titling uses it to never clobber a title
     * the user renamed during the multi-second LLM call (review #3).
     */
    precondition?: (current: SessionMetadata) => boolean,
): Promise<SessionMetadata | null> {
    // Race-safe read-modify-write — must happen entirely under
    // `withSessionsLock` so a concurrent updater (e.g. periodic stats /
    // title patch / runtime-change freeze) doesn't get its just-applied
    // changes clobbered by us reading a pre-their-write snapshot and
    // writing back the full stale object.
    //
    // Pre-v0.2.14: read happened OUTSIDE the lock, so two concurrent
    // updaters could each compute `{...session, ...patch_X}` from the
    // same snapshot and the second writer would silently drop the first
    // writer's fields. Now: read fresh under the lock, patch, write back
    // — all atomic. (review-by-codex F3.)
    ensureStorageDir();
    let result: SessionMetadata | null = null;
    await withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();
        const idx = all.findIndex(s => s.id === sessionId);
        if (idx < 0) {
            // session not found — leave result=null
            return;
        }
        if (precondition && !precondition(all[idx])) {
            // CAS guard failed against the in-lock snapshot — skip the write.
            return;
        }
        const updated = mergeSessionMetadataPatch(all[idx], updates);
        all[idx] = updated;
        try {
            await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
            result = updated;
        } catch (error) {
            console.error('[SessionStore] updateSessionMetadata write failed:', error);
        }
    });
    return result;
}

export async function commitPreparedSessionForFirstUserTurn(
    sessionId: string,
    params: {
        messageText?: string;
        title?: string;
        runtimeSessionId?: string;
        origin?: SessionMetadata['origin'];
        lastActiveAt?: string;
        lastMessagePreview?: string;
    },
): Promise<SessionMetadata | null> {
    ensureStorageDir();
    const title = params.title ?? generateSessionTitle(params.messageText ?? '');
    let result: SessionMetadata | null = null;

    await withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();
        const idx = all.findIndex(s => s.id === sessionId);
        if (idx < 0) return;

        const current = all[idx];
        const patch: Partial<SessionMetadata> = {};
        const canSetDefaultTitle = current.title === 'New Chat' && current.titleSource !== 'user';

        if (canSetDefaultTitle && title && title !== current.title) {
            patch.title = title;
            patch.titleSource = 'default';
        }
        if (!current.origin && params.origin) {
            patch.origin = params.origin;
        }
        if (params.runtimeSessionId && current.runtimeSessionId !== params.runtimeSessionId) {
            patch.runtimeSessionId = params.runtimeSessionId;
        }
        if (current.materializationState === 'prepared') {
            patch.materializationState = undefined;
            patch.materializationSourceSessionId = undefined;
            patch.lastMessagePreview = params.lastMessagePreview;
            if (params.lastActiveAt) {
                patch.lastActiveAt = monotonicLastActiveAt(current.lastActiveAt, params.lastActiveAt);
            }
        }

        if (Object.keys(patch).length === 0) {
            result = current;
            return;
        }

        const updated: SessionMetadata = { ...current, ...patch };
        all[idx] = updated;
        await atomicWriteSessionsFile(JSON.stringify(all, null, 2));
        result = updated;
    });

    return result;
}

export async function removeMcpServerFromSessionSnapshots(serverId: string): Promise<number> {
    ensureStorageDir();
    let updatedCount = 0;
    await withSessionsLock(async () => {
        const all = await readSessionsIndexForWrite();
        const next = all.map(session => {
            if (!Array.isArray(session.mcpEnabledServers) || !session.mcpEnabledServers.includes(serverId)) {
                return session;
            }
            updatedCount++;
            return {
                ...session,
                mcpEnabledServers: session.mcpEnabledServers.filter(id => id !== serverId),
            };
        });

        if (updatedCount === 0) {
            return;
        }
        await atomicWriteSessionsFile(JSON.stringify(next, null, 2));
    });
    return updatedCount;
}

/**
 * Create a new session for the given agent directory.
 *
 * `snapshot` is the partial SessionMetadata produced by the caller (typically via
 * `snapshotForOwnedSession()` for Desktop/Cron or `snapshotForImSession()` for IM).
 * Hand-assembling fields here is forbidden — go through the helpers in
 * `utils/session-snapshot.ts` so a new field added later cannot silently bypass
 * snapshot capture (PRD §6.2 pit-of-success).
 */
export async function createSession(agentDir: string, snapshot?: Partial<SessionMetadata>): Promise<SessionMetadata> {
    const session = createSessionMetadata(agentDir, snapshot);
    await saveSessionMetadata(session);
    console.log(`[SessionStore] Created session ${session.id} for ${agentDir} runtime=${session.runtime} configSnapshot=${session.configSnapshotAt ? 'yes' : 'no'}`);
    return session;
}

/**
 * Update session title from first message if needed
 */
export async function updateSessionTitleFromMessage(sessionId: string, message: string): Promise<void> {
    const session = getSessionMetadata(sessionId);
    if (!session || session.title !== 'New Chat') {
        return;
    }

    const title = generateSessionTitle(message);
    await updateSessionMetadata(sessionId, { title, titleSource: 'default' });
}

/**
 * Save attachment data to disk
 * @returns Relative path to the attachment
 */
export function saveAttachment(
    sessionId: string,
    attachmentId: string,
    fileName: string,
    base64Data: string,
    mimeType: string
): string {
    ensureStorageDir();

    // Create session-specific attachments directory
    const sessionAttachmentsDir = join(ATTACHMENTS_DIR, sessionId);
    if (!existsSync(sessionAttachmentsDir)) {
        ensureDirSync(sessionAttachmentsDir);
    }

    // Determine file extension
    const ext = mimeType.split('/')[1] || 'bin';
    const safeFileName = `${attachmentId}.${ext}`;
    const filePath = join(sessionAttachmentsDir, safeFileName);

    // Decode base64 and write to file
    try {
        const buffer = Buffer.from(base64Data, 'base64');
        writeFileSync(filePath, buffer);
        console.log(`[SessionStore] Saved attachment: ${filePath}`);
        return `${sessionId}/${safeFileName}`;
    } catch (error) {
        console.error('[SessionStore] Failed to save attachment:', error);
        throw error;
    }
}

/**
 * Get absolute path to attachment
 */
export function getAttachmentPath(relativePath: string): string {
    return join(ATTACHMENTS_DIR, relativePath);
}
