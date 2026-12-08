/**
 * Latin word context checkers
 */

import { isLatinChar } from '../../../char.mjs';

// U+00B7 MIDDLE DOT - it belongs to a latin word when it sits
// between two latin letters (e.g. the catalan 'ela geminada': l·l)
const MIDDLE_DOT = '\u00B7';

/**
 * Check if the char at a given offset is a middle dot surrounded
 * by latin letters, so it joins the surrounding latin word
 * @param {ContextParams} contextParams context params
 * @param {number} offset an offset from the current char
 */
function isJoiningMiddleDot(contextParams, offset) {
    if (contextParams.get(offset) !== MIDDLE_DOT) return false;
    const prevChar = contextParams.get(offset - 1);
    const nextChar = contextParams.get(offset + 1);
    return (
        prevChar !== null && isLatinChar(prevChar) &&
        nextChar !== null && isLatinChar(nextChar)
    );
}

function latinWordStartCheck(contextParams) {
    const char = contextParams.current;
    const prevChar = contextParams.get(-1);
    return (
        // ? latin first char
        (prevChar === null && isLatinChar(char)) ||
        // ? latin char preceded with a non latin char
        (!isLatinChar(prevChar) && !isJoiningMiddleDot(contextParams, -1) && isLatinChar(char))
    );
}

function latinWordEndCheck(contextParams) {
    const nextChar = contextParams.get(1);
    return (
        // ? last latin char
        (nextChar === null) ||
        // ? next char is not latin
        (!isLatinChar(nextChar) && !isJoiningMiddleDot(contextParams, 1))
    );
}

export default {
    startCheck: latinWordStartCheck,
    endCheck: latinWordEndCheck
};
