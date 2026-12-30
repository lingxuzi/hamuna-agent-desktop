"""G-036 虚构品牌定位与场景宣传片：沉稳男声公开音色 + 空间感 CC0 底乐 + 切镜呼啸与落版钟声"""
from pathlib import Path
from synth import assets, bell, whoosh

def score(m):
    assets(m, Path(__file__).parent, music=0.24, duck=0.46, voice=0.96)
    m.put(whoosh(m, 0.45, 200, 1400), 4.85, 0.14)
    m.put(whoosh(m, 0.45, 240, 1600), 9.25, 0.14)
    m.put(bell(523.25, 1.3), 12.6, 0.13)
