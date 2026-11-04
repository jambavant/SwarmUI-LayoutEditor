// Layout Editor - format profiles.
// A profile decides which element types and fields the editor shows, adds its own validation,
// and converts the canonical model to and from the prompt string a model reads.
(function () {
    'use strict';
    let LE = window.LayoutEditor = window.LayoutEditor || {};

    LE.formats = {};
    LE.formatOrder = [];

    LE.registerFormat = function (profile) {
        LE.formats[profile.id] = profile;
        if (!LE.formatOrder.includes(profile.id)) {
            LE.formatOrder.push(profile.id);
        }
    };

    /** JSON output styles offered in Options → Output. */
    LE.JSON_STYLES = [
        { id: 'compact', label: 'Compact', title: 'One line, no spaces. Fewest tokens.' },
        { id: 'spaced', label: 'Compact, spaced', title: 'One line with a space after each colon and comma.' },
        { id: 'hybrid', label: 'Hybrid', title: 'One line per short object (the summary, each item); lists of objects are split over lines.' },
        { id: 'pretty', label: 'Pretty', title: 'Fully indented: one value per line.' }
    ];

    /** True for a value that the hybrid style always keeps on one line: a primitive, or an array of primitives. */
    function isFlat(v) {
        if (v === null || typeof v != 'object') {
            return true;
        }
        return Array.isArray(v) && v.every(x => x === null || typeof x != 'object');
    }

    /** One-line JSON with a space after colons and commas. */
    function spacedJson(v) {
        if (v === null || typeof v != 'object') {
            return JSON.stringify(v);
        }
        if (Array.isArray(v)) {
            return `[${v.map(spacedJson).join(', ')}]`;
        }
        let keys = Object.keys(v).filter(k => v[k] !== undefined);
        return `{${keys.map(k => `${JSON.stringify(k)}: ${spacedJson(v[k])}`).join(', ')}}`;
    }

    /**
     * Hybrid style: objects whose values are all flat (strings, numbers, arrays of those) stay on one line,
     * anything holding objects is split, one entry per line. A MOSS layout reads as one line per item.
     */
    function hybridJson(v, indent, depth) {
        let leaf = isFlat(v) || (!Array.isArray(v) && Object.values(v).every(isFlat));
        if (leaf) {
            return spacedJson(v);
        }
        let pad = indent.repeat(depth + 1);
        let end = indent.repeat(depth);
        if (Array.isArray(v)) {
            if (!v.length) {
                return '[]';
            }
            return `[\n${v.map(x => pad + hybridJson(x, indent, depth + 1)).join(',\n')}\n${end}]`;
        }
        let keys = Object.keys(v).filter(k => v[k] !== undefined);
        if (!keys.length) {
            return '{}';
        }
        return `{\n${keys.map(k => `${pad}${JSON.stringify(k)}: ${hybridJson(v[k], indent, depth + 1)}`).join(',\n')}\n${end}}`;
    }

    /** Serializes a value in one of the LE.JSON_STYLES; indent is '2', '4' or 'tab'. */
    LE.formatJson = function (value, style, indent) {
        let ind = indent == 'tab' ? '\t' : ' '.repeat(parseInt(indent) || 2);
        switch (style) {
            case 'spaced':
                return spacedJson(value);
            case 'hybrid':
                return hybridJson(value, ind, 0);
            case 'pretty':
                return JSON.stringify(value, null, ind);
            default:
                return JSON.stringify(value);
        }
    };

    /** Nonempty trimmed strings from a list (MOSS rejects empty strings in meta, tags and palette). */
    function cleanList(list) {
        return Array.isArray(list) ? list.map(v => String(v).trim()).filter(v => v) : [];
    }

    LE.getFormat = function (id) {
        return LE.formats[id] || LE.formats[LE.formatOrder[0]];
    };

    /** Extracts the outermost JSON object from a prompt that may have text around it. */
    LE.extractJsonObject = function (str) {
        if (typeof str != 'string') {
            return null;
        }
        let start = str.indexOf('{');
        let end = str.lastIndexOf('}');
        if (start == -1 || end <= start) {
            return null;
        }
        try {
            return JSON.parse(str.substring(start, end + 1));
        }
        catch (e) {
            return null;
        }
    };

    // ------------------------------------------------------------------ MOSS-Image
    // Spec: https://github.com/OpenMOSS/MOSS-Image/blob/main/USERGUIDE.md (Layout Prompts)
    // bbox = [y_min, x_min, y_max, x_max], absolute pixels, origin at the canvas center.

    let MOSS_TYPES = [
        { id: 'text', label: 'Text', key: 't' },
        { id: 'object', label: 'Object', key: 'o' },
        { id: 'character', label: 'Character', key: 'c' }
    ];

    /** Official summary.canvas values (MOSS-Image prompt-enhancer skill, references/layout.md). */
    let MOSS_CANVAS = [
        { id: 'single', label: 'single', title: 'One image' },
        { id: 'multi_panel', label: 'multi_panel', title: 'Several panels, e.g. a comic page or a before/after' },
        { id: 'collage', label: 'collage', title: 'Several pictures combined, e.g. a mood board' }
    ];

    let moss = {
        id: 'moss',
        name: 'MOSS-Image',
        description: 'OpenMOSS MOSS-Image layout JSON (centered pixel coordinates, yxyx).',
        sceneLabel: 'Scene caption',
        scenePlaceholder: 'Describe the whole image: subject, setting, style, medium, lighting and colors.',
        metaSuggestions: ['poster', 'photo', 'illustration', 'infographic', 'comic', 'anime', '3d render', 'product shot'],
        hasCanvasField: true,
        compatClasses: ['moss-image'],

        /** Element types offered by this format (object, character and text are all official labels). */
        types(model) {
            return MOSS_TYPES;
        },

        canvasOptions: MOSS_CANVAS,

        /** Fields the inspector shows for a box of the given type. */
        itemFields(type) {
            return type == 'text' ? ['caption', 'text', 'tags', 'palette'] : ['caption', 'tags', 'palette'];
        },

        /** Example caption shown in an empty caption field, per type. */
        placeholder(type) {
            if (type == 'text') {
                return 'How the text looks: e.g. "Bold white sans-serif title with a soft drop shadow".';
            }
            if (type == 'character') {
                return 'Who it is and what they do: e.g. "A young woman in a yellow raincoat, laughing, holding an umbrella".';
            }
            return 'What it is: e.g. "A red steel road bicycle clamped in a grey repair stand".';
        },

        textPlaceholder: 'The exact words to render. Press Enter for a line break.',

        /** Label written to the prompt for an item (Character falls back to Object when disabled). */
        typeForExport(model, item) {
            return item.type;
        },

        /** Format-specific checks, added to the shared ones in le-validate.js. */
        validate(model) {
            let issues = [];
            if (!model.scene.caption.trim()) {
                issues.push({ level: 'warning', message: 'The scene caption is empty. MOSS-Image reads it as the description of the whole image.' });
            }
            let canvas = model.scene.canvas || 'single';
            if (!MOSS_CANVAS.some(c => c.id == canvas)) {
                issues.push({ level: 'info', message: `Canvas "${canvas}" is not one of the official values (single, multi_panel, collage).` });
            }
            return issues;
        },

        /** Builds the MOSS layout object: summary, items with centered yxyx pixel boxes, coordinate format. */
        exportObject(model) {
            let halfW = model.width / 2;
            let halfH = model.height / 2;
            let summary = {};
            if (model.scene.meta.length) {
                summary.meta = model.scene.meta.slice();
            }
            summary.canvas = model.scene.canvas || 'single';
            summary.caption = model.scene.caption.trim();
            let palette = cleanList(model.scene.palette);
            if (palette.length) {
                summary.palette = palette;
            }
            let items = [];
            for (let item of model.items) {
                if (!item.visible) {
                    continue;
                }
                let p = LE.itemPixels(model, item);
                let label = this.typeForExport(model, item);
                let out = { label: label, caption: (item.caption || '').trim() };
                if (label == 'text') {
                    out.text = item.text || '';
                }
                out.bbox = [
                    Math.round(p.y1 - halfH),
                    Math.round(p.x1 - halfW),
                    Math.round(p.y2 - halfH),
                    Math.round(p.x2 - halfW)
                ];
                // Optional fields go last, in the order the official guidance lists them.
                for (let k of ['tags', 'palette']) {
                    let list = cleanList(item[k]);
                    if (list.length) {
                        out[k] = list;
                    }
                }
                items.push(out);
            }
            return {
                summary: summary,
                items: items,
                bbox_coord_space: 'abs_centralized',
                bbox_format: 'yxyx'
            };
        },

        /** The prompt string: the layout object as JSON, in the style chosen in Options → Output. */
        exportPrompt(model) {
            return LE.formatJson(this.exportObject(model), model.options.jsonStyle, model.options.jsonIndent);
        },

        /** True when the string looks like a MOSS layout prompt. */
        detect(str) {
            let obj = LE.extractJsonObject(str);
            return !!(obj && Array.isArray(obj.items) && (obj.summary || obj.bbox_format || obj.bbox_coord_space));
        },

        /**
         * Parses a MOSS layout prompt into the given model (the model supplies width/height, since the JSON has none).
         * Returns { model, notes } or throws an Error with a readable message.
         */
        importPrompt(str, baseModel) {
            let obj = LE.extractJsonObject(str);
            if (!obj) {
                throw new Error('No JSON object found.');
            }
            if (!Array.isArray(obj.items)) {
                throw new Error('This JSON has no "items" list, so it is not a MOSS layout.');
            }
            let notes = [];
            let model = LE.cloneModel(baseModel);
            model.formatId = 'moss';
            let summary = obj.summary || {};
            model.scene.caption = typeof summary.caption == 'string' ? summary.caption : '';
            model.scene.meta = Array.isArray(summary.meta) ? summary.meta.map(String) : [];
            model.scene.canvas = typeof summary.canvas == 'string' ? summary.canvas : 'single';
            model.scene.palette = cleanList(summary.palette);
            // An official pixel draft (prompt-enhancer skill) carries its own canvas size.
            if (Number.isInteger(obj.width) && Number.isInteger(obj.height) && obj.width > 0 && obj.height > 0) {
                model.width = LE.round16(obj.width);
                model.height = LE.round16(obj.height);
            }
            let format = (obj.bbox_format || 'yxyx').toLowerCase();
            let space = (obj.bbox_coord_space || 'abs_centralized').toLowerCase();
            if (format != 'yxyx' && format != 'xyxy') {
                throw new Error(`Unsupported bbox_format "${obj.bbox_format}".`);
            }
            if (space != 'abs_centralized' && space != 'abs') {
                throw new Error(`Unsupported bbox_coord_space "${obj.bbox_coord_space}".`);
            }
            let W = model.width, H = model.height;
            let outside = false;
            model.items = [];
            for (let raw of obj.items) {
                if (!raw || !Array.isArray(raw.bbox) || raw.bbox.length != 4) {
                    notes.push('Skipped an item without a valid 4-number bbox.');
                    continue;
                }
                let [a, b, c, d] = raw.bbox.map(Number);
                let x1, y1, x2, y2;
                if (format == 'yxyx') {
                    y1 = a; x1 = b; y2 = c; x2 = d;
                }
                else {
                    x1 = a; y1 = b; x2 = c; y2 = d;
                }
                if (space == 'abs_centralized') {
                    x1 += W / 2; x2 += W / 2; y1 += H / 2; y2 += H / 2;
                }
                if (x1 < -1 || y1 < -1 || x2 > W + 1 || y2 > H + 1) {
                    outside = true;
                }
                let label = String(raw.label || 'object').toLowerCase();
                if (label == 'obj') {
                    label = 'object';
                }
                if (!['text', 'object', 'character'].includes(label)) {
                    notes.push(`Unknown label "${raw.label}" imported as Object.`);
                    label = 'object';
                }
                let item = LE.newItem(label, 0, 0, 0, 0);
                item.caption = typeof raw.caption == 'string' ? raw.caption : '';
                item.text = typeof raw.text == 'string' ? raw.text : '';
                item.tags = cleanList(raw.tags);
                item.palette = cleanList(raw.palette);
                LE.setItemPixels(model, item, Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
                model.items.push(item);
            }
            if (outside) {
                notes.push(`Some boxes fall outside ${W}×${H}. The layout was probably made for another resolution: set the canvas size it was made for.`);
            }
            return { model: model, notes: notes };
        }
    };

    LE.registerFormat(moss);
})();
