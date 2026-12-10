// browser_throttle.rs — per-host navigation pacing for the embedded browser
//
// WHY THIS EXISTS
// ---------------
// The embedded browser already looks like a real user in every dimension that
// matters for bot detection: a real engine, a real Chrome UA, the user's own
// cookies, and its own JS running the site's scripts. The one signal that is
// still machine-shaped is *cadence*: an Agent can fire ten page loads at the
// same host in two seconds, which no human does, and several sites respond by
// throttling or challenging the session.
//
// So: enforce a minimum interval between navigations to the same host, and
// vary it with jitter so the gaps never line up on a fixed period.
//
// WHAT IS **NOT** THROTTLED
// -------------------------
// Read-only work (`browser read` / `status`) makes ZERO network requests — it
// reads the DOM of a page that is already loaded. Delaying it would slow the
// Agent down for no anti-detection benefit, so it is deliberately exempt.
// `click` / `fill` / `submit` are interactions *inside* a page the user is
// watching; making a visible button press lag by seconds reads as a broken UI.
// Their navigations still count, though: the `on_page_load` hook records every
// navigation that actually happened, wherever it came from, so the next
// explicit navigate measures against real history instead of guessing.
//
// The decision logic is a pure function (`throttle_delay_ms`) with the clock
// and the jitter seed passed in, so it is testable without sleeping.
//
// WHAT *IS* THROTTLED NOW: POINTER GESTURES IN BURSTS
// ---------------------------------------------------
// The original rule above ("click/fill lag reads as a broken UI") still holds
// for a human's own clicks — they come through the user, not through this
// code. The Agent's clicks are different: it can fire ten of them in two
// seconds, and a site that scores interaction cadence sees exactly that burst
// shape. The first few gestures of a stretch stay instant (the user watching
// the panel must not see lag); only a *burst* — more than
// `GESTURE_BURST_FREE` gestures within `GESTURE_BURST_WINDOW_MS` — pays
// `human_delay_ms`, which also scales with the gap that closed the burst so
// the cadence never settles onto a beat a page could key on.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Minimum gap between two navigations to the same host. Two seconds still
/// feels responsive in a panel the user is watching, while capping a burst at
/// ~30 loads/minute — below the threshold most rate limiters trip on, and
/// comfortably in the range a human clicking around produces.
const MIN_NAVIGATION_INTERVAL_MS: u64 = 2_000;

/// Upper bound on the random extra added to every gap. Varies the observable
/// period between 2.0s and 3.2s so the pattern is not a metronome.
const NAVIGATION_JITTER_MS: u64 = 1_200;

/// When the previous navigation to `host` happened at `last_ms`, how long a
/// navigation starting at `now_ms` must wait before it may fire.
///
/// `seed` supplies the jitter (in `0..=jitter_ms`); it is passed in rather than
/// generated here so tests are deterministic. A `last_ms` in the future is not
/// an error — `wait_for_host` reserves a slot ahead of the sleep, and a second
/// caller arriving mid-wait must measure from that reserved slot.
pub fn throttle_delay_ms(
    last_ms: Option<u64>,
    now_ms: u64,
    min_interval_ms: u64,
    jitter_ms: u64,
    seed: u64,
) -> u64 {
    let Some(last_ms) = last_ms else {
        // First contact with this host in this process: nothing to pace
        // against. Waiting here would punish the common "open one page" case.
        return 0;
    };
    let jitter = if jitter_ms == 0 {
        0
    } else {
        seed % (jitter_ms + 1)
    };
    last_ms
        .saturating_add(min_interval_ms)
        .saturating_add(jitter)
        .saturating_sub(now_ms)
}

/// Jitter seed for one navigation attempt: FNV-1a over the host plus the
/// current time. Deterministic given the same inputs, different across calls.
fn jitter_seed(host: &str, now_ms: u64) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in host.as_bytes().iter().chain(now_ms.to_le_bytes().iter()) {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis() as u64)
        .unwrap_or(0)
}

/// Last navigation time per host, process-wide (a burst on one host from two
/// tabs is still a burst as far as the site is concerned).
fn hits() -> &'static Mutex<HashMap<String, u64>> {
    static HITS: OnceLock<Mutex<HashMap<String, u64>>> = OnceLock::new();
    HITS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn lock_hits() -> std::sync::MutexGuard<'static, HashMap<String, u64>> {
    // A panic while holding this lock must not disable pacing for the rest of
    // the process — the map is trivially recoverable.
    hits()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Pace the navigation that is about to happen to `host`: sleep out whatever
/// the minimum interval still requires, then record the slot.
pub async fn wait_for_host(host: &str) {
    if host.is_empty() {
        return;
    }
    let now = now_ms();
    let delay = {
        let mut hits = lock_hits();
        let delay = throttle_delay_ms(
            hits.get(host).copied(),
            now,
            MIN_NAVIGATION_INTERVAL_MS,
            NAVIGATION_JITTER_MS,
            jitter_seed(host, now),
        );
        // Reserve the slot *before* sleeping: a concurrent caller must measure
        // from when this navigation will fire, not from when it started
        // waiting, or both would wake up together.
        hits.insert(host.to_string(), now.saturating_add(delay));
        delay
    };
    if delay > 0 {
        tokio::time::sleep(Duration::from_millis(delay)).await;
    }
}

/// Record a navigation that already happened. Called from the page-load hook
/// so click-driven loads count toward the next host's pacing.
pub fn record_navigation(host: &str) {
    if host.is_empty() {
        return;
    }
    lock_hits().insert(host.to_string(), now_ms());
}

// ── Gesture pacing ────────────────────────────────────────────────────────

/// Gestures allowed inside one window before the stretch counts as a burst.
/// Four is roughly what a person does on one screen in two seconds (open a
/// card, back, next card); the fifth in that window is already machine-fast.
const GESTURE_BURST_FREE: u32 = 4;

/// Window the count is kept over.
const GESTURE_BURST_WINDOW_MS: u64 = 2_500;

/// Longest a burst may be slowed before the user starts reading it as a
/// broken interface. The scaling below still produces long gaps for a real
/// burst of twenty — the cap is what keeps a long collection run from feeling
/// stuck.
const GESTURE_BURST_CAP_MS: u64 = 1_500;

fn fnv1a(bytes: &[u8], mut hash: u64) -> u64 {
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    hash
}

/// How long the next gesture must wait so that its cadence reads as human.
///
/// `recent` = gestures from this caller inside the burst window, oldest first
/// (their timestamps *start*). The first `GESTURE_BURST_FREE` are free; from
/// then on every gap is at least `40ms + 8ms × burst size + time since the
/// previous gesture (≤300ms)`, jittered by up to
/// 40% in either direction, and never longer than the cap. The base grows with
/// the burst so a long stretch *decelerates* — a constant interval, even with
/// jitter, is still a metronome once a page can see ten of them.
///
/// Depends on the previous gesture's timestamp so a stalled page load widens
/// the interval too: a gap is only widened, never narrowed below the base, so
/// a late start cannot accidentally make the next one look tighter.
pub fn human_delay_ms(recent: &[u64], now_ms: u64, seed: u64) -> u64 {
    // Counted inside the function rather than trusting the caller's window:
    // the shape is "N gestures within GESTURE_BURST_WINDOW_MS", and a test
    // that has to hand-filter first is a test of the caller, not of this.
    let in_window: Vec<u64> = recent
        .iter()
        .copied()
        .filter(|t| now_ms.saturating_sub(*t) <= GESTURE_BURST_WINDOW_MS)
        .collect();
    if in_window.len() < GESTURE_BURST_FREE as usize {
        return 0;
    }
    // Gap to the most recent gesture, including a slot reserved for a gesture
    // that has not landed yet: that slot is this actor's own, and a pending
    // wait is exactly the pace the next one must not undercut.
    let since_prev = now_ms.saturating_sub(in_window.iter().copied().max().unwrap_or(now_ms));
    // Never shorten a gap a human would already take — only widen it. The
    // desired pace grows with the burst so a long stretch decelerates instead
    // of holding one visible period.
    let natural = 40 + 8 * in_window.len() as u64;
    let remaining = natural.saturating_sub(since_prev);
    if remaining == 0 {
        return 0;
    }
    let jitter = (seed % 81) as i64 - 40; // ±40%
    let scaled = ((remaining as i64 * (100 + jitter)) / 100).max(0) as u64;
    scaled.min(GESTURE_BURST_CAP_MS)
}

/// Last gesture timestamps per caller (session id). Keyed per session, not
/// per host: the tell is one *actor* clicking fast, across tabs included.
fn gestures() -> &'static Mutex<HashMap<String, Vec<u64>>> {
    static GESTURES: OnceLock<Mutex<HashMap<String, Vec<u64>>>> = OnceLock::new();
    GESTURES.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Pace the pointer gesture that is about to happen in `key`, then record it.
///
/// Returns the actual wait in milliseconds. Timestamps are recorded *before*
/// the sleep at the moment the gesture will land, so a concurrent gesture in
/// the same session measures from the landing and cannot slip in beside it.
pub async fn wait_for_gesture(key: &str) {
    let now = now_ms();
    let delay = {
        let mut map = gestures()
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let recent = map.entry(key.to_string()).or_default();
        // A reserved future slot is this actor's own pending gesture: it must
        // stay counted, or a burst would spend its whole allowance again on
        // every call and never slow down. Only *past* slots age out.
        recent.retain(|t| *t > now || now.saturating_sub(*t) <= GESTURE_BURST_WINDOW_MS);
        let seed = fnv1a(key.as_bytes(), fnv1a(&now.to_le_bytes(), 0xcbf2_9ce4_8422_2325));
        let delay = human_delay_ms(recent, now, seed);
        recent.push(now.saturating_add(delay));
        delay
    };
    if delay > 0 {
        tokio::time::sleep(Duration::from_millis(delay)).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_burst_below_the_free_allowance_is_not_delayed() {
        // Three gestures: the fourth has not happened yet, so nothing to pace.
        let recent: Vec<u64> = (0..3).map(|i| 10_000 + i * 300).collect();
        assert_eq!(human_delay_ms(&recent, 10_900, 7), 0);
    }

    #[test]
    fn a_gap_wider_than_a_human_pace_is_left_alone() {
        // Four gestures inside the window is a person clicking, not a burst:
        // natural 72ms, and the next arrives 100ms later.
        let recent: Vec<u64> = (0..4).map(|i| 10_000 + i * 100).collect();
        assert_eq!(human_delay_ms(&recent, 10_400, 40), 0);
    }

    #[test]
    fn a_long_pause_resets_the_pace() {
        let recent: Vec<u64> = (0..8).map(|i| 10_000 + i * 100).collect();
        // Last gesture 3s ago: outside the 2.5s window, so only the earlier
        // ones are visible and they are below the free allowance again.
        assert_eq!(human_delay_ms(&recent, 10_800 + 3_000, 40), 0);
    }

    #[test]
    fn the_fifth_gesture_of_a_burst_waits() {
        let recent: Vec<u64> = (0..5).map(|i| 10_000 + i * 300).collect();
        // natural = 40 + 40 = 80ms, arrived 50ms after the last → 30ms left;
        // seed 40 → +0%, so exactly 30.
        assert_eq!(human_delay_ms(&recent, 11_250, 40), 30);
    }

    #[test]
    fn the_wait_scales_with_the_burst_size() {
        let short: Vec<u64> = (0..6).map(|i| 10_000 + i * 100).collect();
        let long: Vec<u64> = (0..12).map(|i| 10_000 + i * 100).collect();
        assert!(human_delay_ms(&long, 11_100, 40) > human_delay_ms(&short, 10_500, 40));
    }

    #[test]
    fn the_wait_is_jittered_around_the_base() {
        let recent: Vec<u64> = (0..5).map(|i| 10_000 + i * 300).collect();
        let low = human_delay_ms(&recent, 11_200, 0);
        let high = human_delay_ms(&recent, 11_200, 80);
        assert!(low < high, "{low} !< {high}");
    }

    #[test]
    fn the_wait_is_capped() {
        let recent: Vec<u64> = (0..200).map(|i| 10_000 + i).collect();
        assert_eq!(human_delay_ms(&recent, 10_200, 80), GESTURE_BURST_CAP_MS);
    }

    #[test]
    fn first_navigation_to_a_host_is_not_delayed() {
        assert_eq!(throttle_delay_ms(None, 1_000, 2_000, 1_200, 42), 0);
    }

    #[test]
    fn a_navigation_inside_the_window_waits_the_remainder() {
        // last=1000, min=2000, jitter resolves to 500 → target 3500.
        assert_eq!(
            throttle_delay_ms(Some(1_000), 1_000, 2_000, 1_000, 500),
            2_500
        );
        assert_eq!(
            throttle_delay_ms(Some(1_000), 2_000, 2_000, 1_000, 500),
            1_500
        );
    }

    #[test]
    fn a_navigation_past_the_window_is_not_delayed() {
        assert_eq!(throttle_delay_ms(Some(1_000), 3_500, 2_000, 1_000, 500), 0);
        assert_eq!(throttle_delay_ms(Some(1_000), 9_000, 2_000, 1_000, 500), 0);
    }

    #[test]
    fn jitter_stays_within_its_bound_and_varies() {
        let mut seen = std::collections::HashSet::new();
        for seed in 0..200u64 {
            let delay = throttle_delay_ms(Some(0), 0, 2_000, 1_200, seed);
            assert!(
                (2_000..=3_200).contains(&delay),
                "jittered delay {delay} escaped 2000..=3200 for seed {seed}"
            );
            seen.insert(delay);
        }
        assert!(
            seen.len() > 50,
            "jitter collapsed to {} distinct gaps; a fixed period is what \
             makes the cadence machine-shaped in the first place",
            seen.len()
        );
    }

    #[test]
    fn zero_jitter_yields_exactly_the_minimum_interval() {
        assert_eq!(throttle_delay_ms(Some(0), 0, 2_000, 0, 123), 2_000);
    }

    #[test]
    fn a_reserved_slot_in_the_future_extends_the_wait() {
        // A slot reserved at now+3000: the next caller must wait 3000 + the
        // full interval, not the interval minus zero elapsed.
        assert_eq!(throttle_delay_ms(Some(4_000), 1_000, 2_000, 0, 0), 5_000);
    }
}
