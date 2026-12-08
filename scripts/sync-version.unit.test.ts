import { describe, expect, it } from 'vitest';
import { bumpLockVersion } from './sync-version.js';

const LF_LOCK = `[[package]]
name = "app_lib"
version = "0.1.0"

[[package]]
name = "hamuna"
version = "1.0.33"
dependencies = [
 "axum",
]

[[package]]
name = "zerocopy"
version = "0.8.0"
`;

describe('bumpLockVersion', () => {
    it('改本包 version，不动依赖条目', () => {
        const next = bumpLockVersion(LF_LOCK, 'hamuna', '1.0.34');
        expect(next).toBe(LF_LOCK.replace('version = "1.0.33"', 'version = "1.0.34"'));
        expect(next).toContain('"zerocopy"\nversion = "0.8.0"');
    });

    // 回归：Windows git（core.autocrlf=true）把 Cargo.lock 检出成 CRLF，
    // 写死 `\n` 的正则匹配不到 → Windows Release 在 postversion 钩子里 exit 1。
    it('CRLF 的 Cargo.lock 也能改，且不破坏原有换行', () => {
        const crlfLock = LF_LOCK.replace(/\n/g, '\r\n');
        const next = bumpLockVersion(crlfLock, 'hamuna', '1.0.34');
        expect(next).not.toBeNull();
        expect(next).toContain('name = "hamuna"\r\nversion = "1.0.34"\r\n');
        // 整份内容只差版本数字：LF 未被改成混合换行
        expect(next).toBe(crlfLock.replace('version = "1.0.33"', 'version = "1.0.34"'));
    });

    it('找不到条目返回 null，不误改依赖', () => {
        const next = bumpLockVersion(LF_LOCK, 'not-this-crate', '1.0.34');
        expect(next).toBeNull();
        expect(LF_LOCK).toContain('version = "1.0.33"');
    });
});
