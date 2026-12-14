// Local, zero-CDN ZIP & DOCX Reader/Writer for AuthorCult
// Supports importing .docx files into rich HTML and exporting rich HTML + page settings to valid .docx files.
(function (global) {
    'use strict';

    // Precomputed CRC32 table for ZIP generation
    const crcTable = (function () {
        const table = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 0xFF];
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function strToUint8(str) {
        return new TextEncoder().encode(str);
    }

    function uint8ToStr(bytes) {
        return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    }

    // Decompress raw deflate bytes using browser DecompressionStream
    async function inflateRaw(compressedBytes) {
        if (typeof DecompressionStream === 'undefined') {
            throw new Error('Browser does not support DecompressionStream for compressed DOCX files.');
        }
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(compressedBytes);
        writer.close();
        const reader = ds.readable.getReader();
        const chunks = [];
        let totalLen = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            totalLen += value.length;
        }
        const out = new Uint8Array(totalLen);
        let offset = 0;
        for (const c of chunks) {
            out.set(c, offset);
            offset += c.length;
        }
        return out;
    }

    // Parse ZIP central directory and extract named entries
    async function unzipEntries(arrayBuffer) {
        const view = new DataView(arrayBuffer);
        const bytes = new Uint8Array(arrayBuffer);

        // Locate End of Central Directory (EOCD: 0x06054b50)
        let eocdOffset = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
            if (view.getUint32(i, true) === 0x06054b50) {
                eocdOffset = i;
                break;
            }
        }
        if (eocdOffset === -1) {
            throw new Error('Invalid DOCX/ZIP archive (missing EOCD signature).');
        }

        const totalEntries = view.getUint16(eocdOffset + 10, true);
        const cdOffset = view.getUint32(eocdOffset + 16, true);
        const entries = {};
        let ptr = cdOffset;

        for (let i = 0; i < totalEntries; i++) {
            if (view.getUint32(ptr, true) !== 0x02014b50) break;
            const compression = view.getUint16(ptr + 10, true);
            const compressedSize = view.getUint32(ptr + 20, true);
            const fileNameLen = view.getUint16(ptr + 28, true);
            const extraLen = view.getUint16(ptr + 30, true);
            const commentLen = view.getUint16(ptr + 32, true);
            const localHeaderOffset = view.getUint32(ptr + 42, true);

            const nameBytes = bytes.slice(ptr + 46, ptr + 46 + fileNameLen);
            const fileName = uint8ToStr(nameBytes);
            ptr += 46 + fileNameLen + extraLen + commentLen;

            // Read local file header to find actual data start
            const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
            const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
            const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
            const compData = bytes.slice(dataStart, dataStart + compressedSize);

            if (fileName === 'word/document.xml') {
                if (compression === 0) {
                    entries[fileName] = uint8ToStr(compData);
                } else if (compression === 8) {
                    const raw = await inflateRaw(compData);
                    entries[fileName] = uint8ToStr(raw);
                } else {
                    throw new Error('Unsupported ZIP compression method in DOCX: ' + compression);
                }
            }
        }
        return entries;
    }

    function escapeHtml(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function escapeXml(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    // Parse DOCX file into sanitized rich HTML for AuthorCult editor
    async function parseDocxToHtml(arrayBuffer) {
        const entries = await unzipEntries(arrayBuffer);
        const xmlText = entries['word/document.xml'];
        if (!xmlText) {
            throw new Error('Not a valid Word (.docx) document: word/document.xml not found.');
        }

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
        const body = xmlDoc.getElementsByTagName('w:body')[0] || xmlDoc.getElementsByTagName('body')[0];
        if (!body) {
            throw new Error('Could not read document body from DOCX.');
        }

        const paragraphs = body.getElementsByTagName('w:p');
        let htmlParts = [];

        for (let i = 0; i < paragraphs.length; i++) {
            const p = paragraphs[i];
            const pPr = p.getElementsByTagName('w:pPr')[0];
            let tag = 'p';
            let styleAttr = '';

            if (pPr) {
                const pStyle = pPr.getElementsByTagName('w:pStyle')[0];
                if (pStyle) {
                    const val = (pStyle.getAttribute('w:val') || '').toLowerCase();
                    if (val === 'heading1' || val === 'title') tag = 'h1';
                    else if (val === 'heading2' || val === 'subtitle') tag = 'h2';
                    else if (val === 'heading3') tag = 'h3';
                }
                const jc = pPr.getElementsByTagName('w:jc')[0];
                if (jc) {
                    const align = jc.getAttribute('w:val');
                    if (align === 'center' || align === 'right') {
                        styleAttr = ' style="text-align:' + align + ';"';
                    } else if (align === 'both') {
                        styleAttr = ' style="text-align:justify;"';
                    }
                }
            }

            const runs = p.getElementsByTagName('w:r');
            let runHtml = '';
            for (let r = 0; r < runs.length; r++) {
                const run = runs[r];
                // Check for page break inside run
                const brs = run.getElementsByTagName('w:br');
                let hasPageBreak = false;
                for (let b = 0; b < brs.length; b++) {
                    if (brs[b].getAttribute('w:type') === 'page') {
                        hasPageBreak = true;
                    }
                }
                if (hasPageBreak) {
                    htmlParts.push('<div class="page-break" contenteditable="false">— Page Break —</div>');
                }

                const tNodes = run.getElementsByTagName('w:t');
                let txt = '';
                for (let t = 0; t < tNodes.length; t++) {
                    txt += tNodes[t].textContent || '';
                }
                if (!txt) continue;

                let chunk = escapeHtml(txt);
                const rPr = run.getElementsByTagName('w:rPr')[0];
                if (rPr) {
                    const isBold = rPr.getElementsByTagName('w:b').length > 0;
                    const isItalic = rPr.getElementsByTagName('w:i').length > 0;
                    const isUnderline = rPr.getElementsByTagName('w:u').length > 0;
                    const colorEl = rPr.getElementsByTagName('w:color')[0];
                    let colorHex = colorEl ? colorEl.getAttribute('w:val') : '';

                    if (colorHex && /^[0-9a-fA-F]{6}$/.test(colorHex) && colorHex.toLowerCase() !== 'auto') {
                        chunk = '<span style="color:#' + colorHex + ';">' + chunk + '</span>';
                    }
                    if (isUnderline) chunk = '<u>' + chunk + '</u>';
                    if (isItalic) chunk = '<em>' + chunk + '</em>';
                    if (isBold) chunk = '<strong>' + chunk + '</strong>';
                }
                runHtml += chunk;
            }

            if (runHtml.trim().length > 0) {
                htmlParts.push('<' + tag + styleAttr + '>' + runHtml + '</' + tag + '>');
            }
        }

        return htmlParts.join('\n') || '<p></p>';
    }

    // Build a valid STORED ZIP archive from { name, content } array
    function createZipBlob(files) {
        const localParts = [];
        const centralParts = [];
        let offset = 0;

        for (const f of files) {
            const nameBytes = strToUint8(f.name);
            const dataBytes = (f.content instanceof Uint8Array) ? f.content : strToUint8(f.content);
            const crc = crc32(dataBytes);

            // Local file header (30 bytes + name)
            const lfh = new Uint8Array(30 + nameBytes.length);
            const lView = new DataView(lfh.buffer);
            lView.setUint32(0, 0x04034b50, true);
            lView.setUint16(4, 20, true);
            lView.setUint16(6, 0x0800, true); // UTF-8
            lView.setUint16(8, 0, true);      // STORE
            lView.setUint16(10, 0, true);
            lView.setUint16(12, 0, true);
            lView.setUint32(14, crc, true);
            lView.setUint32(18, dataBytes.length, true);
            lView.setUint32(22, dataBytes.length, true);
            lView.setUint16(26, nameBytes.length, true);
            lView.setUint16(28, 0, true);
            lfh.set(nameBytes, 30);

            localParts.push(lfh, dataBytes);

            // Central directory header (46 bytes + name)
            const cdh = new Uint8Array(46 + nameBytes.length);
            const cView = new DataView(cdh.buffer);
            cView.setUint32(0, 0x02014b50, true);
            cView.setUint16(4, 20, true);
            cView.setUint16(6, 20, true);
            cView.setUint16(8, 0x0800, true);
            cView.setUint16(10, 0, true);
            cView.setUint16(12, 0, true);
            cView.setUint16(14, 0, true);
            cView.setUint32(16, crc, true);
            cView.setUint32(20, dataBytes.length, true);
            cView.setUint32(24, dataBytes.length, true);
            cView.setUint16(28, nameBytes.length, true);
            cView.setUint16(30, 0, true);
            cView.setUint16(32, 0, true);
            cView.setUint16(34, 0, true);
            cView.setUint16(36, 0, true);
            cView.setUint32(38, 0, true);
            cView.setUint32(42, offset, true);
            cdh.set(nameBytes, 46);

            centralParts.push(cdh);
            offset += lfh.length + dataBytes.length;
        }

        let cdSize = 0;
        for (const c of centralParts) cdSize += c.length;

        const eocd = new Uint8Array(22);
        const eView = new DataView(eocd.buffer);
        eView.setUint32(0, 0x06054b50, true);
        eView.setUint16(4, 0, true);
        eView.setUint16(6, 0, true);
        eView.setUint16(8, files.length, true);
        eView.setUint16(10, files.length, true);
        eView.setUint32(12, cdSize, true);
        eView.setUint32(16, offset, true);
        eView.setUint16(20, 0, true);

        return new Blob([...localParts, ...centralParts, eocd], {
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        });
    }

    function rgbToHex(colorStr) {
        if (!colorStr) return '';
        if (colorStr.startsWith('#')) {
            const hex = colorStr.slice(1).toUpperCase();
            return hex.length === 6 ? hex : '';
        }
        const m = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (!m) return '';
        return [m[1], m[2], m[3]].map(n => Number(n).toString(16).padStart(2, '0').toUpperCase()).join('');
    }

    function serializeRunsFromNode(node, fmt) {
        if (node.nodeType === Node.TEXT_NODE) {
            const txt = node.nodeValue || '';
            if (!txt) return '';
            let rPr = '';
            if (fmt.bold) rPr += '<w:b/>';
            if (fmt.italic) rPr += '<w:i/>';
            if (fmt.underline) rPr += '<w:u w:val="single"/>';
            if (fmt.color) rPr += '<w:color w:val="' + fmt.color + '"/>';
            if (fmt.sizeHalfPt) rPr += '<w:sz w:val="' + fmt.sizeHalfPt + '"/><w:szCs w:val="' + fmt.sizeHalfPt + '"/>';
            const rPrXml = rPr ? '<w:rPr>' + rPr + '</w:rPr>' : '';
            return '<w:r>' + rPrXml + '<w:t xml:space="preserve">' + escapeXml(txt) + '</w:t></w:r>';
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return '';
        const tag = node.tagName.toLowerCase();
        if (tag === 'br') {
            return '<w:r><w:br/></w:r>';
        }
        const nextFmt = Object.assign({}, fmt);
        if (tag === 'b' || tag === 'strong') nextFmt.bold = true;
        if (tag === 'i' || tag === 'em') nextFmt.italic = true;
        if (tag === 'u') nextFmt.underline = true;
        if (node.style && node.style.color) {
            const hex = rgbToHex(node.style.color);
            if (hex) nextFmt.color = hex;
        }
        if (node.getAttribute && node.getAttribute('color')) {
            const hex = rgbToHex(node.getAttribute('color'));
            if (hex) nextFmt.color = hex;
        }
        let xml = '';
        for (let i = 0; i < node.childNodes.length; i++) {
            xml += serializeRunsFromNode(node.childNodes[i], nextFmt);
        }
        return xml;
    }

    function htmlBlockToDocxParagraphs(htmlString) {
        const container = document.createElement('div');
        container.innerHTML = htmlString || '<p></p>';
        let outXml = '';

        function processBlock(el, listPrefix) {
            if (el.nodeType === Node.TEXT_NODE) {
                const txt = (el.nodeValue || '').trim();
                if (txt) {
                    outXml += '<w:p><w:r><w:t xml:space="preserve">' + escapeXml(txt) + '</w:t></w:r></w:p>';
                }
                return;
            }
            if (el.nodeType !== Node.ELEMENT_NODE) return;

            const tag = el.tagName.toLowerCase();
            if (el.classList && el.classList.contains('page-break')) {
                outXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
                return;
            }
            if (tag === 'ul' || tag === 'ol') {
                const items = el.children;
                for (let i = 0; i < items.length; i++) {
                    const prefix = (tag === 'ol') ? (i + 1) + '. ' : '• ';
                    processBlock(items[i], prefix);
                }
                return;
            }

            let pStyle = '';
            let sizeHalfPt = 24; // 12pt default
            let boldHeading = false;
            if (tag === 'h1') { pStyle = 'Heading1'; sizeHalfPt = 40; boldHeading = true; }
            else if (tag === 'h2') { pStyle = 'Heading2'; sizeHalfPt = 32; boldHeading = true; }
            else if (tag === 'h3') { pStyle = 'Heading3'; sizeHalfPt = 26; boldHeading = true; }

            let jc = '';
            const align = (el.style && el.style.textAlign) ? el.style.textAlign.toLowerCase() : '';
            if (align === 'center') jc = '<w:jc w:val="center"/>';
            else if (align === 'right') jc = '<w:jc w:val="right"/>';
            else if (align === 'justify') jc = '<w:jc w:val="both"/>';

            let pPr = '';
            if (pStyle) pPr += '<w:pStyle w:val="' + pStyle + '"/>';
            if (jc) pPr += jc;
            const pPrXml = pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '';

            let runsXml = '';
            if (listPrefix) {
                runsXml += '<w:r><w:t xml:space="preserve">' + escapeXml(listPrefix) + '</w:t></w:r>';
            }
            for (let i = 0; i < el.childNodes.length; i++) {
                runsXml += serializeRunsFromNode(el.childNodes[i], {
                    bold: boldHeading,
                    italic: false,
                    underline: false,
                    color: '',
                    sizeHalfPt: sizeHalfPt
                });
            }
            outXml += '<w:p>' + pPrXml + runsXml + '</w:p>';
        }

        for (let i = 0; i < container.childNodes.length; i++) {
            processBlock(container.childNodes[i], '');
        }
        return outXml || '<w:p/>';
    }

    function mmToTwips(mm) {
        return Math.round((Number(mm) || 25) * 56.6929);
    }

    function getPageDimensionsTwips(ps) {
        const size = (ps && ps.pageSize) ? ps.pageSize : 'A4';
        if (size === 'A5') return { w: mmToTwips(148), h: mmToTwips(210) };
        if (size === 'Letter') return { w: 12240, h: 15840 };
        if (size === 'Legal') return { w: 12240, h: 20160 };
        if (size === 'Custom') return { w: mmToTwips(ps.customWidthMm || 210), h: mmToTwips(ps.customHeightMm || 297) };
        return { w: mmToTwips(210), h: mmToTwips(297) }; // A4
    }

    // Export sections (chapters, ideas, or full library) to a valid .docx Blob
    function exportSectionsToDocxBlob(sections, pageSettings) {
        let bodyXml = '';
        for (let i = 0; i < sections.length; i++) {
            const sec = sections[i];
            if (i > 0 && sec.pageBreakBefore) {
                bodyXml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
            }
            if (sec.heading) {
                bodyXml += '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:t>' + escapeXml(sec.heading) + '</w:t></w:r></w:p>';
            }
            if (sec.subheading) {
                bodyXml += '<w:p><w:r><w:rPr><w:i/><w:color w:val="6B2737"/></w:rPr><w:t>' + escapeXml(sec.subheading) + '</w:t></w:r></w:p>';
            }
            if (sec.html) {
                bodyXml += htmlBlockToDocxParagraphs(sec.html);
            }
        }

        const dims = getPageDimensionsTwips(pageSettings);
        const mTop = mmToTwips(pageSettings ? pageSettings.marginTopMm : 25);
        const mBot = mmToTwips(pageSettings ? pageSettings.marginBottomMm : 25);
        const mLeft = mmToTwips(pageSettings ? pageSettings.marginLeftMm : 25);
        const mRight = mmToTwips(pageSettings ? pageSettings.marginRightMm : 25);

        const sectPr = '<w:sectPr>' +
            '<w:headerReference w:type="default" r:id="rId2"/>' +
            '<w:footerReference w:type="default" r:id="rId3"/>' +
            '<w:pgSz w:w="' + dims.w + '" w:h="' + dims.h + '"/>' +
            '<w:pgMar w:top="' + mTop + '" w:right="' + mRight + '" w:bottom="' + mBot + '" w:left="' + mLeft + '" w:header="720" w:footer="720" w:gutter="0"/>' +
            '</w:sectPr>';

        const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<w:body>' + bodyXml + sectPr + '</w:body></w:document>';

        const headerText = (pageSettings && pageSettings.headerText) ? pageSettings.headerText : '';
        const footerText = (pageSettings && pageSettings.footerText) ? pageSettings.footerText : '';
        const hAlign = (pageSettings && pageSettings.headerPosition) ? pageSettings.headerPosition : 'center';
        const fAlign = (pageSettings && pageSettings.footerPosition) ? pageSettings.footerPosition : 'center';

        const headerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
            '<w:p><w:pPr><w:jc w:val="' + escapeXml(hAlign) + '"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="5C493E"/></w:rPr><w:t>' + escapeXml(headerText) + '</w:t></w:r></w:p></w:hdr>';

        const footerXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
            '<w:p><w:pPr><w:jc w:val="' + escapeXml(fAlign) + '"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="5C493E"/></w:rPr><w:t>' + escapeXml(footerText) + '</w:t></w:r></w:p></w:ftr>';

        const contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-openxmlformats-package.relationships+xml"/>'.replace('openxmlformats-openxmlformats', 'openxmlformats') +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
            '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
            '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' +
            '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
            '</Types>';

        const relsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
            '</Relationships>';

        const docRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
            '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
            '</Relationships>';

        const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
            '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>' +
            '</w:styles>';

        return createZipBlob([
            { name: '[Content_Types].xml', content: contentTypesXml },
            { name: '_rels/.rels', content: relsXml },
            { name: 'word/_rels/document.xml.rels', content: docRelsXml },
            { name: 'word/styles.xml', content: stylesXml },
            { name: 'word/header1.xml', content: headerXml },
            { name: 'word/footer1.xml', content: footerXml },
            { name: 'word/document.xml', content: documentXml }
        ]);
    }


    // Extract all entries as Uint8Array from a ZIP archive (used for complete backups)
    async function unzipAllBytes(arrayBuffer) {
        const view = new DataView(arrayBuffer);
        const bytes = new Uint8Array(arrayBuffer);
        let eocdOffset = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
            if (view.getUint32(i, true) === 0x06054b50) {
                eocdOffset = i;
                break;
            }
        }
        if (eocdOffset === -1) {
            throw new Error('Invalid ZIP archive (missing EOCD signature).');
        }
        const totalEntries = view.getUint16(eocdOffset + 10, true);
        const cdOffset = view.getUint32(eocdOffset + 16, true);
        const entries = {};
        let ptr = cdOffset;
        for (let i = 0; i < totalEntries; i++) {
            if (view.getUint32(ptr, true) !== 0x02014b50) break;
            const compression = view.getUint16(ptr + 10, true);
            const compressedSize = view.getUint32(ptr + 20, true);
            const fileNameLen = view.getUint16(ptr + 28, true);
            const extraLen = view.getUint16(ptr + 30, true);
            const commentLen = view.getUint16(ptr + 32, true);
            const localHeaderOffset = view.getUint32(ptr + 42, true);
            const nameBytes = bytes.slice(ptr + 46, ptr + 46 + fileNameLen);
            const fileName = uint8ToStr(nameBytes);
            ptr += 46 + fileNameLen + extraLen + commentLen;
            if (fileName.endsWith('/')) continue;
            const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
            const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
            const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
            const compData = bytes.slice(dataStart, dataStart + compressedSize);
            if (compression === 0) {
                entries[fileName] = compData;
            } else if (compression === 8) {
                entries[fileName] = await inflateRaw(compData);
            } else {
                throw new Error('Unsupported ZIP compression method: ' + compression);
            }
        }
        return entries;
    }

    global.AuthorCultDocx = {
        parseDocxToHtml: parseDocxToHtml,
        exportSectionsToDocxBlob: exportSectionsToDocxBlob
    };

    global.AuthorCultZip = {
        createZipBlob: createZipBlob,
        unzipAllBytes: unzipAllBytes
    };
})(window);
