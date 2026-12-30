"""C-199 Manim 数学几何证明：单位圆描出波形 → 搬动四个三角形证明 sin²θ + cos²θ = 1 → 转一整圈，两块面积叠起来始终是 1。
横屏圆在左、波往右走；竖屏圆在上、波往下走，投影线始终水平或垂直。"""
import os

import numpy as np
from manim import (
    DOWN, LEFT, RIGHT, UP, Create, Circle, DashedLine, Dot, FadeIn, FadeOut, LaggedStart, Line, MathTex, Arc,
    NumberPlane, Polygon, Rectangle, ReplacementTransform, Scene, Square, Text, TransformFromCopy, ValueTracker,
    VGroup, VMobject, Write, always_redraw, config, linear, smooth, Indicate,
)

PORTRAIT = os.environ.get("MANIM_AR", "16x9") == "9x16"
FONT = os.environ.get("MANIM_CJK_FONT", "Noto Sans SC")
config.frame_width, config.frame_height = (9, 16) if PORTRAIT else (16, 9)

BG, INK, DIM = "#0b1020", "#eef2f7", "#7f8ba6"
SIN, COS, ONE, TRI = "#FFB347", "#5CD0B3", "#FFFF66", "#3E8FD0"
DUR = 10.0


def V(x, y):
    return np.array([x, y, 0.0])


def cap(s):
    """底部一行说明"""
    return Text(s, font=FONT, font_size=34 if PORTRAIT else 30, color=INK).move_to(V(0, -6.75 if PORTRAIT else -3.88))


class UnitCircleSineProof(Scene):
    def construct(self):
        self.camera.background_color = BG
        plane = NumberPlane(
            x_range=[-9, 9, 1], y_range=[-9, 9, 1],
            background_line_style={"stroke_color": "#2c4470", "stroke_width": 1.2, "stroke_opacity": .42},
            axis_config={"stroke_opacity": 0},
        )
        self.add(plane)
        self.trace()
        self.proof()
        self.sweep()

    # ---- 1：圆上的点转一圈，描出波形（0–3.1 秒） ----
    def trace(self):
        th = ValueTracker(0.0)
        if PORTRAIT:
            c, r = V(0, 3.35), 2.45
            head = Text("转一圈，画出一条波", font=FONT, font_size=52, color=INK, weight="BOLD").move_to(V(0, 7.0))
            o, L = V(0, .1), 5.7
            wave = lambda t: V(r * np.cos(t), o[1] - L * t / (2 * np.pi))
            ticks = [(1, r"\tfrac{\pi}{2}"), (2, r"\pi"), (3, r"\tfrac{3\pi}{2}"), (4, r"2\pi")]
            axis = VGroup(Line(o + UP * .15, o + DOWN * (L + .25), color=DIM, stroke_width=3),
                          *[DashedLine(V(-3.0, o[1] - L * k / 4), V(2.9, o[1] - L * k / 4), color="#3a4b70", stroke_width=2, dash_length=.12) for k, _ in ticks])
            marks = VGroup(*[MathTex(s, font_size=56, color=DIM).move_to(V(-3.55, o[1] - L * k / 4)) for k, s in ticks])
            name, col = r"\cos\theta", COS
        else:
            c, r = V(-5.0, -.1), 2.35
            head = Text("转一圈，画出一条波", font=FONT, font_size=44, color=INK, weight="BOLD").move_to(V(0, 3.75))
            o, L = V(-1.9, -.1), 8.9
            wave = lambda t: V(o[0] + L * t / (2 * np.pi), o[1] + r * np.sin(t))
            ticks = [(1, r"\tfrac{\pi}{2}"), (2, r"\pi"), (3, r"\tfrac{3\pi}{2}"), (4, r"2\pi")]
            axis = VGroup(Line(o + LEFT * .15, o + RIGHT * (L + .25), color=DIM, stroke_width=3),
                          *[DashedLine(V(o[0] + L * k / 4, o[1] + 2.4), V(o[0] + L * k / 4, o[1] - 2.4), color="#3a4b70", stroke_width=2, dash_length=.12) for k, _ in ticks])
            marks = VGroup(*[MathTex(s, font_size=46, color=DIM).move_to(V(o[0] + L * k / 4, -2.95)) for k, s in ticks])
            name, col = r"\sin\theta", SIN
        P = lambda: c + r * V(np.cos(th.get_value()), np.sin(th.get_value()))
        W = lambda: wave(min(2 * np.pi, th.get_value()))
        foot = lambda: V(P()[0], c[1])
        circle = Circle(radius=r, color=TRI, stroke_width=6).move_to(c)
        cross = VGroup(Line(c + LEFT * r * 1.14, c + RIGHT * r * 1.14), Line(c + DOWN * r * 1.14, c + UP * r * 1.14)).set_stroke(DIM, 2)
        radius = always_redraw(lambda: Line(c, P(), color=ONE, stroke_width=7))
        cosl = always_redraw(lambda: Line(c, foot() + V(1e-3, 0), color=COS, stroke_width=8))
        sinl = always_redraw(lambda: Line(foot(), P() + V(0, 1e-3), color=SIN, stroke_width=8))
        arc = always_redraw(lambda: Arc(.5, 0, max(.01, th.get_value() % (2 * np.pi)), arc_center=c, color=INK, stroke_width=4))
        proj = always_redraw(lambda: DashedLine(P(), W() + V(1e-3, 1e-3), color=col, stroke_width=3, dash_length=.13))
        dots = always_redraw(lambda: VGroup(Dot(P(), radius=.12, color=ONE), Dot(W(), radius=.12, color=col)))

        def curve():
            m = VMobject(stroke_color=col, stroke_width=8)
            m.set_points_smoothly([wave(t) for t in np.linspace(0, min(2 * np.pi, max(.02, th.get_value())), 60)])
            return m

        name_m = MathTex(name, font_size=72, color=col).move_to(V(3.5, -1.35) if PORTRAIT else V(4.85, 1.3))
        text = cap("高度在变，角度匀速" if not PORTRAIT else "左右在变，角度匀速")
        self.play(FadeIn(head, shift=DOWN * .2), Create(circle), Create(cross), Create(axis), FadeIn(marks, text), run_time=.6)
        curve_m = always_redraw(curve)
        self.add(cosl, sinl, arc, radius, proj, curve_m, dots)
        self.play(FadeIn(name_m), th.animate(rate_func=linear).set_value(2 * np.pi), run_time=1.9)
        self.remove(proj)
        self.play(th.animate(rate_func=smooth).set_value(2 * np.pi + np.arctan2(3, 4)), run_time=.3)
        for m in (cosl, sinl, arc, radius, curve_m, dots):
            m.clear_updaters()
        # 停在 θ≈37°：半径、两条直角边成为第 2 段的直角三角形
        t0 = np.arctan2(3, 4)
        tri = Polygon(c, c + V(r * np.cos(t0), 0), c + r * V(np.cos(t0), np.sin(t0)), color=TRI, fill_opacity=.85, stroke_color=INK, stroke_width=4)
        self.play(FadeOut(head, marks, axis, curve_m, dots, name_m, text, cosl, sinl, arc, radius), FadeIn(tri), run_time=.35)
        self.stage1 = VGroup(circle, cross)
        self.tri0 = tri

    # ---- 2：同一个大正方形，四个三角形换位置（3.1–7.2 秒） ----
    def proof(self):
        k = 5.6 if PORTRAIT else 4.45                          # 斜边画多长
        a, b = .8 * k, .6 * k
        s = a + b
        org = V(-s / 2, .2 - s / 2) if PORTRAIT else V(-6.9, .35 - s / 2)
        q = lambda x, y: org + V(x, y)

        def tri(*p):
            return Polygon(*[q(*i) for i in p], color=INK, stroke_width=4, fill_color=TRI, fill_opacity=.88)
        T = [tri((0, 0), (a, 0), (0, b)), tri((s, 0), (s, a), (a, 0)), tri((s, s), (b, s), (s, a)), tri((0, s), (0, b), (b, s))]
        big = Square(s, color=INK, stroke_width=5).move_to(q(s / 2, s / 2))
        hyp = Polygon(q(a, 0), q(s, a), q(b, s), q(0, b), stroke_width=0, fill_color=ONE, fill_opacity=.92)
        one = MathTex("1", font_size=120, color=BG).move_to(q(s / 2, s / 2))
        lab = VGroup(MathTex(r"\cos\theta", font_size=58, color=COS).next_to(q(a / 2, 0), DOWN, buff=.16),
                     MathTex(r"\sin\theta", font_size=58, color=SIN).next_to(q(a + b / 2, 0), DOWN, buff=.16))

        fs = 92 if PORTRAIT else 84
        fx = (lambda y: V(0, y)) if PORTRAIT else (lambda y: V(4.05, y))
        head = Text("搬一搬三角形", font=FONT, font_size=52 if PORTRAIT else 44, color=INK, weight="BOLD")
        head.move_to(V(0, 7.0) if PORTRAIT else V(4.05, 2.75))
        text = cap("空出来的正方形，边长是 1")
        self.play(FadeOut(self.stage1), ReplacementTransform(self.tri0, T[0]), FadeIn(head), run_time=.45)
        self.play(LaggedStart(*[TransformFromCopy(T[i - 1], T[i]) for i in (1, 2, 3)], lag_ratio=.3), Create(big), FadeIn(lab, text), run_time=.7)
        self.add(hyp)
        self.bring_to_front(*T, big)
        self.play(FadeIn(hyp, one), run_time=.3)
        self.wait(.2)
        self.play(FadeOut(hyp, one, text), run_time=.2)
        # 三个三角形平移，黄方块让出两块：cos²θ 和 sin²θ
        A = Polygon(q(0, b), q(a, b), q(a, s), q(0, s), stroke_width=0, fill_color=COS, fill_opacity=.92)
        B = Polygon(q(a, 0), q(s, 0), q(s, b), q(a, b), stroke_width=0, fill_color=SIN, fill_opacity=.92)
        la = MathTex(r"\cos^2\theta", font_size=76 if PORTRAIT else 64, color=BG).move_to(q(a / 2, b + a / 2))
        lb = MathTex(r"\sin^2\theta", font_size=60 if PORTRAIT else 50, color=BG).move_to(q(a + b / 2, b / 2))
        text2 = cap("三角形没变，空出来的面积也没变")
        self.play(LaggedStart(T[2].animate.shift(V(-b, -a)), T[3].animate.shift(V(a, 0)), T[1].animate.shift(V(0, b)), lag_ratio=.45),
                  FadeIn(text2), run_time=.75, rate_func=smooth)
        self.add(A, B)
        self.bring_to_front(*T, big)
        eq = MathTex(r"\cos^2\theta", "+", r"\sin^2\theta", "=", "1", font_size=fs if PORTRAIT else 76).move_to(fx(5.35 if PORTRAIT else .75))
        eq[0].set_color(COS); eq[2].set_color(SIN); eq[4].set_color(ONE)
        self.play(FadeIn(A, B), run_time=.2)
        fly = [e.copy().scale_to_fit_height(m.height).move_to(m).set_color(BG) for e, m in ((eq[0], la), (eq[2], lb))]
        self.add(la, lb)
        self.play(ReplacementTransform(fly[0], eq[0]), ReplacementTransform(fly[1], eq[2]), Write(VGroup(eq[1], eq[3], eq[4])), run_time=.6)
        self.play(FadeOut(head), run_time=.2)
        self.wait(.15)
        self.eq = eq
        self.play(FadeOut(*T, big, A, B, la, lb, lab, text2), eq.animate.move_to(V(0, 6.75 if PORTRAIT else 3.6)), run_time=.35)

    # ---- 3：转一整圈，两块面积叠起来始终是 1（7.2–10 秒） ----
    def sweep(self):
        th = ValueTracker(.0)
        if PORTRAIT:
            c, r, x0, wd, y0, h = V(0, 3.15), 2.35, -3.7, 7.4, -5.3, 4.7
        else:
            c, r, x0, wd, y0, h = V(-5.1, -.35), 2.3, -1.7, 8.8, -2.65, 4.6
        P = lambda: c + r * V(np.cos(th.get_value()), np.sin(th.get_value()))
        foot = lambda: V(P()[0], c[1])
        circle = Circle(radius=r, color=TRI, stroke_width=6).move_to(c)
        tri = always_redraw(lambda: Polygon(c, foot() + V(1e-3, 0), P() + V(0, 1e-3), stroke_width=0, fill_color=TRI, fill_opacity=.45))
        legs = always_redraw(lambda: VGroup(Line(c, foot() + V(1e-3, 0), color=COS, stroke_width=9), Line(foot(), P() + V(0, 1e-3), color=SIN, stroke_width=9),
                                            Line(c, P(), color=ONE, stroke_width=7), Dot(P(), radius=.13, color=ONE)))
        box = Rectangle(width=wd, height=h, color=DIM, stroke_width=3).move_to(V(x0 + wd / 2, y0 + h / 2))

        def area(lo, hi, col):
            t = np.linspace(0, max(.03, th.get_value()), 90)
            X = x0 + wd * t / (2 * np.pi)
            pts = [V(x, y0 + h * v) for x, v in zip(X, hi(t))] + [V(x, y0 + h * v) for x, v in zip(X[::-1], lo(t)[::-1])]
            return Polygon(*pts, stroke_width=0, fill_color=col, fill_opacity=.9)
        s2 = always_redraw(lambda: area(lambda t: 0 * t, lambda t: np.sin(t) ** 2, SIN))
        c2 = always_redraw(lambda: area(lambda t: np.sin(t) ** 2, lambda t: 0 * t + 1, COS))
        cur = always_redraw(lambda: Line(V(x0 + wd * th.get_value() / (2 * np.pi), y0 - .12), V(x0 + wd * th.get_value() / (2 * np.pi), y0 + h + .12), color=ONE, stroke_width=5))
        lab = VGroup(MathTex("1", font_size=46, color=ONE).move_to(V(x0 - .32, y0 + h)), MathTex("0", font_size=46, color=DIM).move_to(V(x0 - .32, y0)))
        text = cap("转到哪个角度，两块加起来都是 1")
        self.play(Create(circle), Create(box), FadeIn(lab, text), run_time=.35)
        self.add(tri, legs, c2, s2, cur)
        self.bring_to_front(box)
        ls = MathTex(r"\sin^2\theta", font_size=66, color=BG).move_to(V(x0 + wd / 4, y0 + h * .4))
        lc = MathTex(r"\cos^2\theta", font_size=66, color=BG).move_to(V(x0 + wd / 2, y0 + h * .72))
        self.play(th.animate(rate_func=linear).set_value(np.pi * 1.15), run_time=.8)
        self.add(ls, lc)
        self.play(th.animate(rate_func=linear).set_value(2 * np.pi), run_time=.7)
        self.play(Indicate(self.eq, color=ONE, scale_factor=1.06), run_time=.45)
        self.wait(max(.05, DUR - self.renderer.time))
