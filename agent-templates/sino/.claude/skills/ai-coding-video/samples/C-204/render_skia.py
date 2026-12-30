#!/usr/bin/env python3
"""C-204 金融 K 线行情复盘：NumPy 生成确定性 OHLC 行情与 MA5/MA12 均线，Skia 离屏绘制暗色交易终端 K 线图、成交量柱与突破放量标注，零浏览器直接输出 MP4。"""
import math
from functools import lru_cache
import sys
from pathlib import Path
import numpy as np
import skia

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import skiakit as K  # noqa: E402

DUR, FPS, STILL = 4.5, 30, 4.1


def market_data():
    # Deterministic fictional OHLCV series (48 bars) with consolidation -> breakout rally
    rng = np.random.default_rng(204)
    N = 48
    closes = np.zeros(N)
    opens = np.zeros(N)
    highs = np.zeros(N)
    lows = np.zeros(N)
    vols = np.zeros(N)
    price = 102.0
    for i in range(N):
        drift = 0.05 if i < 20 else (0.95 if i < 38 else 0.35)
        chg = drift + rng.normal(0, 1.35)
        opens[i] = price
        closes[i] = price + chg
        highs[i] = max(opens[i], closes[i]) + abs(rng.normal(0.6, 0.5))
        lows[i] = min(opens[i], closes[i]) - abs(rng.normal(0.6, 0.5))
        vols[i] = rng.uniform(18, 42) * (1.8 if 20 <= i <= 26 else 1.0)
        price = closes[i]

    return opens, highs, lows, closes, vols


def trailing_ma(values, window):
    """只用当日及之前的收盘价。凑满窗口之前不画均线。"""
    sums = np.cumsum(np.r_[0., values], dtype=np.float64)
    result = np.full(len(values), np.nan)
    result[window - 1:] = (sums[window:] - sums[:-window]) / window
    return result


def find_event(highs, closes, vols):
    # 收盘超过前 20 日最高价，当日成交量至少是此前 5 日均量的 1.25 倍。
    for i in range(20, len(closes)):
        ratio = vols[i] / np.mean(vols[i - 5:i])
        if closes[i] > max(highs[i - 20:i]) and ratio >= 1.25:
            return i, ratio
    return None, None


@lru_cache(None)
def paint(rgb, alpha=255, width=0):
    p = skia.Paint(Color=(alpha << 24) | rgb, AntiAlias=True)
    if width:
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(width)
        p.setStrokeJoin(skia.Paint.kRound_Join)
        p.setStrokeCap(skia.Paint.kRound_Cap)
    return p


class Chart:
    def __init__(self, portrait):
        self.portrait = portrait
        self.w, self.h = (720, 1280) if portrait else (1280, 720)
        self.st = K.Stage("9x16" if portrait else "16x9")
        self.c = self.st.canvas
        self.zh = K.zh(__file__)
        self.mono = K.mono()
        self.fonts = {}
        self.o, self.hi, self.lo, self.close, self.vol = market_data()
        self.ma5, self.ma12 = (trailing_ma(self.close, n) for n in (5, 12))
        self.event, self.ratio = find_event(self.hi, self.close, self.vol)
        self.low = 5 * math.floor(min(self.lo) / 5)
        self.high = 5 * math.ceil((max(self.hi) + 2) / 5)

    def text(self, s, x, y, size, color, align='left', zh=False):
        key = (size, zh)
        if key not in self.fonts:
            self.fonts[key] = skia.Font(self.zh if zh else self.mono, size)
        font = self.fonts[key]
        offset = {'left': 0, 'right': 1, 'center': .5}[align] * font.measureText(s)
        self.c.drawString(s, x - offset, y, font, paint(color))

    def frame(self, t):
        w, h, v, c, txt = self.w, self.h, self.portrait, self.c, self.text
        white, muted, faded = 0xF2F5FF, 0xA6B7CE, 0x74879F
        green, pink, gold, sky = 0x40E2B2, 0xFF6F85, 0xFFC458, 0x63C3FF
        left, end = (40, w - 40) if v else (54, w - 54)
        right = end - 95
        top, bottom = (305, 898) if v else (184, 509)
        vol_top, vol_bottom = (977, 1169) if v else (562, 645)
        count = len(self.close)
        step = (right - left) / count

        def x(i):
            return left + (i + .5) * step

        def y(p):
            return bottom - (p - self.low) * (bottom - top) / (self.high - self.low)

        def rect(x0, y0, width, height, brush, radius=0):
            c.drawRoundRect(skia.Rect.MakeXYWH(x0, y0, width, height), radius, radius, brush)

        # 开头已有六个交易日。事件处停顿，最后保留 0.6 秒完整走势图。
        event = self.event
        if event is None:
            n = 6 + (count - 6) * min(1., t / 3.9)
        elif t < 2.1:
            n = 6 + (event + 1 - 6) * t / 2.1
        else:
            n = event + 1 + (count - event - 1) * min(1., max(0., (t - 2.4) / 1.5))
        last = math.floor(n + 1e-8) - 1
        price = self.close[last]
        pct = (price / self.o[0] - 1) * 100
        tone = green if pct >= 0 else pink
        c.clear(0xFF0A111D)
        bg = skia.GradientShader.MakeLinear([(0, 0), (w * .57, h)], [0xFF142339, 0xFF0B1422, 0xFF090F19])
        rect(0, 0, w, h, skia.Paint(Shader=bg))
        c.drawCircle(left + 6, 36, 5, paint(green))
        txt('AI-IDX   /   DAILY', left + 22, 42, 17, muted)
        txt('模拟行情', left + 228, 42, 17, muted, zh=True)
        txt(f'DAY  {last+1:02d} / {count}', end, 43, 18, muted, 'right')
        txt('科技指数', left, 103, 42, white, zh=True)
        txt(f'{price:.2f}', left if v else left + 210, 177 if v else 105, 62 if v else 52, white)
        pct_x = left + (261 if v else 432)
        txt(f'{pct:+.1f}%', pct_x, 173 if v else 102, 33 if v else 30, tone)
        txt('区间涨跌', pct_x + (152 if v else 138), 171 if v else 101, 18, muted, zh=True)
        if not v:
            for j, (label, val) in enumerate([('开', self.o[last]), ('高', self.hi[last]), ('低', self.lo[last])]):
                xx = end - (2 - j) * 141
                txt(label, xx - 98, 99, 17, muted, zh=True)
                txt(f'{val:.2f}', xx, 100, 19, white, 'right')
        legend_y = 247 if v else 151
        for j, (key, values, col) in enumerate([('MA5', self.ma5, gold), ('MA12', self.ma12, sky)]):
            xx = left + j * (275 if v else 230)
            c.drawLine(xx, legend_y - 7, xx + 27, legend_y - 7, paint(col, 255, 3))
            value = f'{values[last]:.2f}' if np.isfinite(values[last]) else ' --.--'
            txt(f'{key}  {value}', xx + 40, legend_y, 22 if v else 19, col)
        # 共用价格与成交量横轴，右侧单独留出报价列。
        for p in range(self.low, self.high + 1, 5):
            c.drawLine(left, y(p), right, y(p), paint(0xAAC7E5, 34, 1))
            if abs(y(p) - y(price)) > 26:
                txt(str(p), end - 4, y(p) + 6, 17, faded, 'right')
        for day in ([1, 12, 24, 36, 48] if v else [1, 8, 16, 24, 32, 40, 48]):
            xx = x(day - 1)
            c.drawLine(xx, top, xx, vol_bottom, paint(0xA9C8E4, 21, 1))
            txt(f'{day:02d}', xx, vol_bottom + 32, 17, muted, 'center')
        txt('交易日', end, vol_bottom + 32, 16, muted, 'right', True)
        txt('成交量', left, vol_top - 16, 18, muted, zh=True)
        txt(f'{self.vol[last]:.2f}', left + 77, vol_top - 16, 18, white)
        vmax = max(self.vol) * 1.06
        width = step * .61
        for i in range(min(count, last + 2)):
            frac = min(1., max(0., n - i))
            if not frac:
                continue
            o, close = self.o[i], self.close[i]
            col = green if close >= o else pink
            mid = x(i)
            upper = y(o + (self.hi[i] - o) * frac)
            lower = y(o + (self.lo[i] - o) * frac)
            c.drawLine(mid, upper, mid, lower, paint(col, 255, 1.5))
            a, b = y(o), y(o + (close - o) * frac)
            rect(mid - width/2, min(a, b), width, max(1.5, abs(a-b)), paint(col), 1)
            height = self.vol[i] * frac / vmax * (vol_bottom - vol_top)
            rect(mid - width/2, vol_bottom - height, width, height, paint(col, 200 if i == event else 116), 1)
        # 只连接已完成的收盘点，任何一条均线都不会随着后续行情回写。
        for values, period, color in [(self.ma12, 12, sky), (self.ma5, 5, gold)]:
            if last < period - 1:
                continue
            path = skia.Path()
            path.moveTo(x(period - 1), y(values[period - 1]))
            for i in range(period, last + 1):
                path.lineTo(x(i), y(values[i]))
            c.drawPath(path, paint(0x090F19, 150, 4.3))
            c.drawPath(path, paint(color, 255, 2.35))
        yy = y(price)
        for dash in range(left, right, 10):
            c.drawLine(dash, yy, dash + 5, yy, paint(tone, 121, 1))
        rect(right + 9, yy - 16, 86, 32, paint(tone), 4)
        txt(f'{price:.2f}', end - 43, yy + 6, 19, 0x071A23, 'center')
        if event is not None and last >= event:
            xx, cy = x(event), y(self.lo[event]) + 9
            q = min(1., max(0., (t - 2.1) / .32))
            if q < 1:
                c.drawCircle(xx, cy, 8 + q * 26, paint(gold, max(0, int(202 * (1 - q))), 2))
            c.drawCircle(xx, cy, 4.6, paint(gold))
            box_x = xx + (78 if v else 45)
            py = cy + (109 if v else 63) + 16 * (1 - q) ** 3
            c.drawLine(xx, cy, xx, py, paint(gold, 185, 1.5))
            rect(box_x - 125, py, 250, 70, paint(0x262833), 8)
            rect(box_x - 125, py, 250, 70, paint(gold, 180, 1.2), 8)
            txt('放量突破', box_x - 109, py + 29, 21, gold, zh=True)
            txt(f'DAY {event + 1}', box_x + 109, py + 28, 16, muted, 'right')
            txt('成交量 / 前5日均量', box_x - 109, py + 55, 16, white, zh=True)
            txt(f'{self.ratio:.2f}', box_x + 109, py + 55, 19, white, 'right')
        return self.st.rgba()


def make(ar):
    chart = Chart(ar == "9x16")
    return lambda fi: chart.frame(fi / FPS)


if __name__ == "__main__":
    K.main(__file__)
