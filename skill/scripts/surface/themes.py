"""DSH tile defaults sampled from the bundled PPT Master style illustrations."""

import re

ROLES = ('background', 'secondary_bg', 'primary', 'accent', 'secondary_accent', 'body_text')

# Six slide roles in ROLES order, followed by the paired upstream image rendering.
SAMPLES = {
    'blueprint': ('0C3A63 2E6EA8 EAF4FF FBBF24 7FC4FF CFE8FF', 'blueprint'),
    'brutalist': ('EDEAE0 FFFFFF 111111 DC2626 111111 111111', 'screen-print'),
    'chalkboard': ('23423C 1C3833 F4F7EF FDE68A 93C5FD BEE3D0', 'chalkboard'),
    'dark-tech': ('070B16 0C1526 F1F5F9 22D3EE A3E635 7DD3FC', 'digital-dashboard'),
    'data-journalism': ('FFFFFF F8FAFC 111827 C2410C 2563EB 111827', 'editorial'),
    'editorial': ('FBFAF7 EDE9DF 111827 B45309 8A8377 111827', 'editorial'),
    'glassmorphism': ('4F46E5 7C3AED FFFFFF EC4899 22D3EE EDE9FE', 'glassmorphism'),
    'ink-notes': ('FAFAF7 FAFAF7 111827 DC2626 4B5563 1F2937', 'ink-notes'),
    'ink-wash': ('FBF8EF EEE6D2 1F2937 B91C1C 7F1D1D 374151', 'ink-notes'),
    'memphis': ('FFF6EC FFFFFF 111827 F472B6 FDE047 111827', 'flat'),
    'paper-cut': ('EAF3FB FFFFFF 1E4E79 FBBF6E 3E8FCB 1E4E79', 'paper-cut'),
    'photo-editorial': ('1B2A4A 3E3352 FFFFFF F3B77E E08A63 E7DCD2', 'corporate-photo'),
    'pixel-art': ('1A1C2C 2A2F4A FFCD75 41A6F6 EF7D57 94B0C2', 'pixel-art'),
    'sketch-notes': ('FFFBEF DBEAFE 1F2937 FDE68A 2563EB 1F2937', 'sketch-notes'),
    'soft-rounded': ('EAF1FB FFFFFF 0F172A 2563EB 60A5FA 64748B', 'flat'),
    'swiss-minimal': ('FFFFFF ECEFF3 0F172A E4002B 475569 0F172A', 'minimalist-swiss'),
    'vintage-poster': ('EFD9A8 F3E4C4 7C2D12 E07A3E 2E6E5E 7C2D12', 'vintage-poster'),
    'zine': ('F6F1E7 F6F1E7 111827 EC4899 2563EB 111827', 'screen-print'),
}


def palette(style):
    return dict(zip(ROLES, ('#' + color for color in SAMPLES[style][0].split())))


def color_roles(svg, anchors):
    """Map literal SVG paints to the nearest sample role; leave fragment IDs intact."""
    def rgb(color):
        digits = color[1:]
        if len(digits) == 3:
            digits = ''.join(digit * 2 for digit in digits)
        return bytes.fromhex(digits)

    mapped = {}
    for paint in set(re.findall(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', svg)):
        source = rgb(paint)
        mapped[paint] = min(anchors, key=lambda role: sum(
            (a - b) ** 2 for a, b in zip(source, rgb(anchors[role]))))
    return mapped


def recolor(svg, roles, colors):
    return re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b',
                  lambda m: colors.get(roles[m[0]], m[0]), svg)
