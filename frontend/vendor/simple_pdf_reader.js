// Local, zero-CDN Text-Based PDF Extractor for AuthorCult
// Extracts readable text from uncompressed and FlateDecode PDF content streams.
// Clearly detects scanned / image-only PDFs where no text operators exist.
(function (global) {
    'use strict';

    async function inflateZlib(bytes) {
        if (typeof DecompressionStream === 'undefined') return null;
        try {
            const ds = new DecompressionStream('deflate');
            const writer = ds.writable.getWriter();
            writer.write(bytes);
            writer.close();
            const reader = ds.readable.getReader();
            const chunks = [];
            let total = 0;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                chunks.push(value);
                total += value.length;
            }
            const out = new Uint8Array(total);
            let off = 0;
            for (const c of chunks) {
                out.set(c, off);
                off += c.length;
            }
            return out;
        } catch (e) {
            return null;
        }
    }

    function decodePdfLiteral(raw) {
        let out = '';
        for (let i = 0; i < raw.length; i++) {
            const c = raw[i];
            if (c === '\\' && i + 1 < raw.length) {
                const nxt = raw[++i];
                if (nxt === 'n') out += '\n';
                else if (nxt === 'r') out += '\r';
                else if (nxt === 't') out += '\t';
                else if (nxt === '(' || nxt === ')' || nxt === '\\') out += nxt;
                else if (/[0-7]/.test(nxt)) {
                    let oct = nxt;
                    if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
                    if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
                    out += String.fromCharCode(parseInt(oct, 8));
                } else {
                    out += nxt;
                }
            } else {
                out += c;
            }
        }
        return out;
    }

    function extractTextOperators(streamStr) {
        const lines = [];
        // Match BT ... ET text blocks
        const btRegex = /BT([\s\S]*?)ET/g;
        let btMatch;
        while ((btMatch = btRegex.exec(streamStr)) !== null) {
            const block = btMatch[1];
            let blockText = '';
            // Match (...) Tj or [...] TJ
            const opRegex = /\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|\[([\s\S]*?)\]\s*TJ/g;
            let opMatch;
            while ((opMatch = opRegex.exec(block)) !== null) {
                if (opMatch[1] !== undefined) {
                    // TJ array
                    const innerRegex = /\((?:\\.|[^\\()])*\)/g;
                    let inner;
                    while ((inner = innerRegex.exec(opMatch[1])) !== null) {
                        blockText += decodePdfLiteral(inner[0].slice(1, -1));
                    }
                } else {
                    const paren = opMatch[0].match(/^\(([\s\S]*)\)/);
                    if (paren) {
                        blockText += decodePdfLiteral(paren[1]);
                    }
                }
            }
            if (blockText.trim().length > 0) {
                lines.push(blockText.trim());
            }
        }
        return lines.join('\n\n');
    }

    async function extractTextFromPdf(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        const latin1 = new TextDecoder('latin1').decode(bytes);

        if (!latin1.startsWith('%PDF-')) {
            throw new Error('The selected file does not appear to be a valid PDF.');
        }

        let extractedParts = [];
        let pos = 0;

        while (pos < latin1.length) {
            const streamIdx = latin1.indexOf('stream', pos);
            if (streamIdx === -1) break;

            // Check preceding dictionary for FlateDecode
            const dictStart = Math.max(0, streamIdx - 400);
            const dictStr = latin1.slice(dictStart, streamIdx);
            const isFlate = /\/FlateDecode/.test(dictStr);

            let dataStart = streamIdx + 6;
            if (latin1[dataStart] === '\r' && latin1[dataStart + 1] === '\n') dataStart += 2;
            else if (latin1[dataStart] === '\n' || latin1[dataStart] === '\r') dataStart += 1;

            const endStreamIdx = latin1.indexOf('endstream', dataStart);
            if (endStreamIdx === -1) break;

            const rawSlice = bytes.slice(dataStart, endStreamIdx);
            let streamStr = '';
            if (isFlate) {
                const inflated = await inflateZlib(rawSlice);
                if (inflated) {
                    streamStr = new TextDecoder('latin1').decode(inflated);
                }
            } else {
                streamStr = latin1.slice(dataStart, endStreamIdx);
            }

            if (streamStr.indexOf('BT') !== -1) {
                const txt = extractTextOperators(streamStr);
                if (txt.trim().length > 0) {
                    extractedParts.push(txt);
                }
            }

            pos = endStreamIdx + 9;
        }

        const fullText = extractedParts.join('\n\n').trim();
        return {
            text: fullText,
            isScannedOrEmpty: fullText.length === 0
        };
    }

    global.AuthorCultPdf = {
        extractTextFromPdf: extractTextFromPdf
    };
})(window);
