# -*- coding: utf-8 -*-
import io
p = 'tools/build-puzzles.py'
s = io.open(p, encoding='utf-8').read()
old = """CAPS = {
    'mate1': 14, 'mate2': 18, 'mate3': 12, 'doublecheck': 6,
    'fork': 14, 'pin': 12, 'skewer': 10, 'discovered': 10,
    'hanging': 12, 'trapped': 6, 'deflection': 8, 'attraction': 8,
    'sacrifice': 8, 'overload': 6, 'interference': 6, 'quiet': 6,
}"""
new = """CAPS = {
    'mate1': 64, 'mate2': 72, 'mate3': 56, 'doublecheck': 28,
    'fork': 64, 'pin': 56, 'skewer': 48, 'discovered': 48,
    'hanging': 56, 'trapped': 28, 'deflection': 40, 'attraction': 40,
    'sacrifice': 40, 'overload': 28, 'interference': 28, 'quiet': 28,
}"""
assert old in s
s = s.replace(old, new)
s = s.replace('if scanned > 600000:', 'if scanned > 5000000:')
io.open(p, 'w', encoding='utf-8').write(s)
print('caps raised')
