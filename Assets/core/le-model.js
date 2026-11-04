// Layout Editor - core data model.
// Plain script (no modules) so it runs the same inside SwarmUI and from a local file.
// Everything lives on the global `LayoutEditor` namespace.
(function () {
    'use strict';
    let LE = window.LayoutEditor = window.LayoutEditor || {};

    let idCounter = 0;
    LE.uid = function () {
        idCounter++;
        return 'b' + Date.now().toString(36) + idCounter.toString(36);
    };

    LE.clamp = function (v, lo, hi) {
        return Math.max(lo, Math.min(hi, v));
    };

    /** Rounds a pixel value to the nearest multiple of 16, at least 16. */
    LE.round16 = function (v) {
        return Math.max(16, Math.round(v / 16) * 16);
    };

    /**
     * Canonical layout model, independent of any output format.
     * Box geometry is stored normalized (0..1, top-left origin) so a resolution change keeps every box in place.
     */
    LE.newModel = function (formatId) {
        return {
            version: 1,
            formatId: formatId || 'moss',
            width: 1024,
            height: 1024,
            scene: {
                caption: '',
                meta: [],
                palette: [], // summary.palette: colours for the whole image (optional)
                canvas: 'single'
            },
            options: {
                characterType: false,
                // 'compact' | 'spaced' | 'hybrid' | 'pretty' (see LE.formatJson)
                jsonStyle: 'compact',
                // Indent for 'hybrid' and 'pretty': '2', '4' or 'tab'
                jsonIndent: '2'
            },
            items: []
        };
    };

    LE.newItem = function (type, x, y, w, h) {
        return {
            id: LE.uid(),
            type: type || 'object', // 'text' | 'object' | 'character'
            caption: '',
            text: '',
            tags: [], // optional short descriptors (MOSS items[].tags)
            palette: [], // optional colours (MOSS items[].palette)
            x: x, y: y, w: w, h: h, // normalized
            visible: true,
            locked: false
        };
    };

    LE.cloneModel = function (model) {
        return JSON.parse(JSON.stringify(model));
    };

    /** Fills missing fields so models loaded from storage or older versions are always complete. */
    LE.normalizeModel = function (raw) {
        let base = LE.newModel(raw && raw.formatId);
        if (!raw || typeof raw != 'object') {
            return base;
        }
        let m = Object.assign(base, raw);
        m.scene = Object.assign(LE.newModel().scene, raw.scene || {});
        m.options = Object.assign(LE.newModel().options, raw.options || {});
        // Older versions only had a compact on/off switch.
        if (raw.options && typeof raw.options.compactJson == 'boolean' && !raw.options.jsonStyle) {
            m.options.jsonStyle = raw.options.compactJson ? 'compact' : 'pretty';
        }
        delete m.options.compactJson;
        for (let k of ['meta', 'palette']) {
            if (!Array.isArray(m.scene[k])) {
                m.scene[k] = [];
            }
        }
        m.width = LE.round16(parseInt(m.width) || 1024);
        m.height = LE.round16(parseInt(m.height) || 1024);
        m.items = (Array.isArray(raw.items) ? raw.items : []).map(it => {
            let item = Object.assign(LE.newItem('object', 0, 0, 0.1, 0.1), it || {});
            if (!item.id) {
                item.id = LE.uid();
            }
            for (let k of ['x', 'y', 'w', 'h']) {
                item[k] = Number(item[k]) || 0;
            }
            for (let k of ['tags', 'palette']) {
                if (!Array.isArray(item[k])) {
                    item[k] = [];
                }
            }
            return item;
        });
        return m;
    };

    /** Pixel rectangle of an item on the model's canvas, rounded to whole pixels. */
    LE.itemPixels = function (model, item) {
        let x1 = Math.round(item.x * model.width);
        let y1 = Math.round(item.y * model.height);
        let x2 = Math.round((item.x + item.w) * model.width);
        let y2 = Math.round((item.y + item.h) * model.height);
        return { x1: x1, y1: y1, x2: x2, y2: y2, w: x2 - x1, h: y2 - y1 };
    };

    /** Sets an item's geometry from pixel values (top-left x, y, width, height). */
    LE.setItemPixels = function (model, item, x, y, w, h) {
        item.x = x / model.width;
        item.y = y / model.height;
        item.w = w / model.width;
        item.h = h / model.height;
    };

    LE.megapixels = function (model) {
        return (model.width * model.height) / 1000000;
    };

    /** Aspect presets: dimensions near the given megapixel target, multiples of 16. */
    /** Standard colour names (CSS / X11), written with spaces for the prompt; the swatch uses the CSS name. */
    LE.COLOR_NAMES = [
        'alice blue', 'antique white', 'aqua', 'aquamarine', 'azure', 'beige', 'bisque', 'black', 'blanched almond',
        'blue', 'blue violet', 'brown', 'burlywood', 'cadet blue', 'chartreuse', 'chocolate', 'coral',
        'cornflower blue', 'cornsilk', 'crimson', 'cyan', 'dark blue', 'dark cyan', 'dark goldenrod', 'dark gray',
        'dark green', 'dark khaki', 'dark magenta', 'dark olive green', 'dark orange', 'dark orchid', 'dark red',
        'dark salmon', 'dark sea green', 'dark slate blue', 'dark slate gray', 'dark turquoise', 'dark violet',
        'deep pink', 'deep sky blue', 'dim gray', 'dodger blue', 'firebrick', 'floral white', 'forest green',
        'fuchsia', 'gainsboro', 'ghost white', 'gold', 'goldenrod', 'gray', 'green', 'green yellow', 'honeydew',
        'hot pink', 'indian red', 'indigo', 'ivory', 'khaki', 'lavender', 'lavender blush', 'lawn green',
        'lemon chiffon', 'light blue', 'light coral', 'light cyan', 'light goldenrod yellow', 'light gray',
        'light green', 'light pink', 'light salmon', 'light sea green', 'light sky blue', 'light slate gray',
        'light steel blue', 'light yellow', 'lime', 'lime green', 'linen', 'magenta', 'maroon', 'medium aquamarine',
        'medium blue', 'medium orchid', 'medium purple', 'medium sea green', 'medium slate blue',
        'medium spring green', 'medium turquoise', 'medium violet red', 'midnight blue', 'mint cream', 'misty rose',
        'moccasin', 'navajo white', 'navy', 'old lace', 'olive', 'olive drab', 'orange', 'orange red', 'orchid',
        'pale goldenrod', 'pale green', 'pale turquoise', 'pale violet red', 'papaya whip', 'peach puff', 'peru',
        'pink', 'plum', 'powder blue', 'purple', 'rebecca purple', 'red', 'rosy brown', 'royal blue', 'saddle brown',
        'salmon', 'sandy brown', 'sea green', 'seashell', 'sienna', 'silver', 'sky blue', 'slate blue', 'slate gray',
        'snow', 'spring green', 'steel blue', 'tan', 'teal', 'thistle', 'tomato', 'turquoise', 'violet', 'wheat',
        'white', 'white smoke', 'yellow', 'yellow green'
    ];

    /** CSS colour for a palette value ("light sea green" → "lightseagreen", "grey" → "gray"), or null. */
    LE.cssColor = function (value) {
        let v = String(value).trim().toLowerCase();
        let compact = v.replace(/\s+/g, '').replace(/grey/g, 'gray');
        for (let c of [v, compact]) {
            if (window.CSS && CSS.supports('color', c)) {
                return c;
            }
        }
        return null;
    };

    /**
     * Aspect presets, matching SwarmUI's aspect ratio table (and the usual SDXL/Flux resolution buckets):
     * sizes for a 512 side length, scaled to the chosen side length and rounded to 16 px, as SwarmUI does.
     * At 1024 that gives 1024x1024, 1152x896, 1216x832, 1216x768, 1344x768, 1536x640 and the portrait versions.
     * 4:5 and 5:4 are extras (not in SwarmUI's list).
     */
    LE.ASPECT_TABLE = {
        '1:1': [512, 512],
        '4:3': [576, 448],
        '3:2': [608, 416],
        '8:5': [608, 384],
        '16:9': [672, 384],
        '21:9': [768, 320],
        '5:4': [560, 448],
        '3:4': [448, 576],
        '2:3': [416, 608],
        '5:8': [384, 608],
        '9:16': [384, 672],
        '9:21': [320, 768],
        '4:5': [448, 560]
    };
    LE.ASPECTS = Object.keys(LE.ASPECT_TABLE);

    /**
     * Size steps for the presets. Internally each is SwarmUI's "side length" (the 1:1 size: 1024 = SDXL-class),
     * but it is labelled by megapixels because that is what stays the same across aspect ratios.
     */
    LE.BASE_SIDES = [[1024, '≈1 MP'], [1280, '≈1.6 MP'], [1440, '≈2 MP']];

    /** Width and height for an aspect preset at a side length (SwarmUI's math: scale the 512 table, round to 16). */
    LE.dimsForAspect = function (aspect, side) {
        let t = LE.ASPECT_TABLE[aspect] || [512, 512];
        let s = side || 1024;
        return { width: LE.round16(t[0] * s / 512), height: LE.round16(t[1] * s / 512) };
    };

    /** Names the aspect ratio of a size: a preset when it is one (e.g. 1216x832 is "3:2"), otherwise the reduced ratio. */
    LE.describeAspect = function (w, h) {
        let r = w / h;
        for (let a of LE.ASPECTS) {
            let t = LE.ASPECT_TABLE[a];
            if (Math.abs(r / (t[0] / t[1]) - 1) < 0.012) {
                return a;
            }
        }
        for (let a of LE.ASPECTS) {
            let p = a.split(':').map(Number);
            if (Math.abs(r / (p[0] / p[1]) - 1) < 0.012) {
                return a;
            }
        }
        let gcd = (a, b) => b ? gcd(b, a % b) : a;
        let g = gcd(w, h);
        return (w / g) + ':' + (h / g);
    };
})();
