import assert from 'assert';
import Bidi from '../src/bidi.mjs';
import { parse } from '../src/opentype.mjs';
import { readFileSync } from 'fs';
const loadSync = (url, opt) => parse(readFileSync(url), opt);

describe('latinLocalization.mjs', function() {
    let font;

    beforeEach(function () {
        font = loadSync('./test/fonts/FiraSansMedium.woff');
    });

    /**
     * Lay out a text at font size 1000 and collect each glyph's
     * origin and bounding box, plus the advance width of the line.
     */
    function layout(text, options) {
        const glyphs = [];
        font.forEachGlyph(text, 0, 0, 1000, options, (glyph, x, y, fontSize, opts) => {
            const bbox = glyph.getPath(x, y, fontSize, opts, font).getBoundingBox();
            glyphs.push({
                x: x,
                bbox: [bbox.x1, bbox.y1, bbox.x2, bbox.y2]
            });
        });
        return { glyphs: glyphs, width: font.getAdvanceWidth(text, 1000, options) };
    }

    function assertLayout(text, options, expectedGlyphs, expectedWidth) {
        const result = layout(text, options);
        assert.deepEqual(
            result.glyphs.map(g => [g.x].concat(g.bbox)),
            expectedGlyphs
        );
        assert.equal(result.width, expectedWidth);
    }

    describe('latin word context', function() {
        let bidi;
        beforeEach(function() {
            bidi = new Bidi();
            bidi.registerModifier(
                'glyphIndex', null, token => font.charToGlyphIndex(token.char)
            );
            bidi.applyFeatures(font, [{ script: 'latn', tags: ['liga', 'rlig'] }]);
        });

        function latinWords(text) {
            bidi.processText(text);
            const ranges = bidi.tokenizer.getContextRanges('latinWord');
            return ranges.map(range => bidi.tokenizer.rangeToText(range));
        }

        it('should keep a middle dot between latin letters in the same word', function() {
            assert.deepEqual(latinWords('l·l'), ['l·l']);
            assert.deepEqual(latinWords('L·l'), ['L·l']);
            assert.deepEqual(latinWords('col·legi'), ['col·legi']);
        });

        it('should not join a baseline period into a latin word', function() {
            assert.deepEqual(latinWords('L.l'), ['L', 'l']);
        });

        it('should not start a latin word on a lone middle dot', function() {
            assert.deepEqual(latinWords('·'), []);
            assert.deepEqual(latinWords('Hello world'), ['Hello', 'world']);
        });
    });

    describe('glyph substitution', function() {
        it('should keep three glyphs for L + middle dot + l by default', function() {
            assert.deepEqual(font.stringToGlyphIndexes('L·l'), [47, 121, 79]);
            assert.deepEqual(font.stringToGlyphIndexes('l·l'), [79, 121, 79]);
            assert.deepEqual(font.stringToGlyphIndexes('col·legi'),
                [70, 82, 79, 121, 79, 72, 74, 76]);
        });

        it('should substitute the catalan ela geminada when language is CAT', function() {
            assert.deepEqual(font.stringToGlyphIndexes('L·l', { language: 'CAT' }), [683, 79]);
            assert.deepEqual(font.stringToGlyphIndexes('l·l', { language: 'CAT' }), [684, 79]);
            assert.deepEqual(font.stringToGlyphIndexes('col·legi', { language: 'CAT' }),
                [70, 82, 684, 79, 72, 74, 76]);
        });

        it('should not substitute when language is TRK or not given', function() {
            assert.deepEqual(font.stringToGlyphIndexes('L·l', { language: 'TRK' }), [47, 121, 79]);
            assert.deepEqual(font.stringToGlyphIndexes('l·l', { language: 'TRK' }), [79, 121, 79]);
        });

        it('should not mistake a baseline period for a middle dot under CAT', function() {
            assert.deepEqual(font.stringToGlyphIndexes('L.l', { language: 'CAT' }), [47, 17, 79]);
        });

        it('should leave a lone middle dot, a lone L and Hello untouched under CAT', function() {
            assert.deepEqual(font.stringToGlyphIndexes('·', { language: 'CAT' }), [121]);
            assert.deepEqual(font.stringToGlyphIndexes('L', { language: 'CAT' }), [47]);
            assert.deepEqual(font.stringToGlyphIndexes('Hello', { language: 'CAT' }),
                [43, 72, 79, 79, 82]);
        });
    });

    describe('rendering', function() {
        it('should render L + middle dot + l as three glyphs by default', function() {
            assertLayout('L·l', undefined, [
                [0, 105, -689, 483, 0],
                [503, 566, -407, 705, -268],
                [768, 856, -750, 1039, 12]
            ], 1058);
        });

        it('should tuck the middle dot into the letters when language is CAT', function() {
            assertLayout('L·l', { language: 'CAT' }, [
                [0, 105, -689, 483, 0],
                [503, 591, -750, 774, 12]
            ], 793);
            assertLayout('l·l', { language: 'CAT' }, [
                [0, 88, -750, 361, 12],
                [325, 413, -750, 596, 12]
            ], 615);
        });

        it('should keep the three glyphs when language is TRK', function() {
            assertLayout('L·l', { language: 'TRK' }, [
                [0, 105, -689, 483, 0],
                [503, 566, -407, 705, -268],
                [768, 856, -750, 1039, 12]
            ], 1058);
        });

        it('should render l + middle dot + l as three glyphs by default', function() {
            assertLayout('l·l', undefined, [
                [0, 88, -750, 271, 12],
                [290, 353, -407, 492, -268],
                [555, 643, -750, 826, 12]
            ], 845);
        });

        it('should render col·legi as eight glyphs by default', function() {
            assertLayout('col·legi', undefined, [
                [0, 57, -539, 452, 12],
                [466, 523, -539, 993, 12],
                [1050, 1138, -750, 1321, 12],
                [1340, 1403, -407, 1542, -268],
                [1605, 1693, -750, 1876, 12],
                [1895, 1952, -539, 2388, 12],
                [2441, 2472, -586, 2967, 213],
                [2967, 3042, -772, 3171, 0]
            ], 3246);
        });

        it('should render col·legi as seven glyphs when language is CAT', function() {
            assertLayout('col·legi', { language: 'CAT' }, [
                [0, 57, -539, 452, 12],
                [466, 523, -539, 993, 12],
                [1050, 1138, -750, 1411, 12],
                [1375, 1463, -750, 1646, 12],
                [1665, 1722, -539, 2158, 12],
                [2211, 2242, -586, 2737, 213],
                [2737, 2812, -772, 2941, 0]
            ], 3016);
        });

        it('should keep the baseline period of L.l as its own glyph under CAT', function() {
            assertLayout('L.l', { language: 'CAT' }, [
                [0, 105, -689, 483, 0],
                [503, 566, -127, 705, 12],
                [768, 856, -750, 1039, 12]
            ], 1058);
        });

        it('should leave a lone middle dot, a lone L and Hello unchanged under CAT', function() {
            assertLayout('·', { language: 'CAT' }, [
                [0, 63, -407, 202, -268]
            ], 265);
            assertLayout('L', { language: 'CAT' }, [
                [0, 105, -689, 483, 0]
            ], 503);
            assertLayout('Hello', { language: 'CAT' }, [
                [0, 105, -689, 575, 0],
                [680, 737, -539, 1173, 12],
                [1226, 1314, -750, 1497, 12],
                [1516, 1604, -750, 1787, 12],
                [1801, 1858, -539, 2328, 12]
            ], 2385);
        });
    });
});
