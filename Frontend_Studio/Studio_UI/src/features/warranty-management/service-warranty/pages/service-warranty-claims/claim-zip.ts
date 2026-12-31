//===============================================================
// A small zip writer (owner 2026-12-31 : the pictures of a claim
// in one zip file). The files are stored as they are, without
// compression : a JPG / PNG is compressed already. No library.
//===============================================================

export interface ZipEntry
{
    name: string;

    data: Uint8Array;
}

let crcTable: Uint32Array | null = null;

function crc32(data: Uint8Array): number
{
    if (!crcTable)
    {
        crcTable = new Uint32Array(256);

        for (let n = 0; n < 256; n++)
        {
            let c = n;

            for (let k = 0; k < 8; k++)
            {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }

            crcTable[n] = c >>> 0;
        }
    }

    let crc = 0xFFFFFFFF;

    for (let i = 0; i < data.length; i++)
    {
        crc = crcTable[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
    }

    return (crc ^ 0xFFFFFFFF) >>> 0;
}

// "data:image/jpeg;base64,...." -> its bytes
export function dataUrlBytes(dataUrl: string): Uint8Array
{
    const text = atob(dataUrl.substring(dataUrl.indexOf(',') + 1));

    const bytes = new Uint8Array(text.length);

    for (let i = 0; i < text.length; i++)
    {
        bytes[i] = text.charCodeAt(i);
    }

    return bytes;
}

export function makeZip(entries: ZipEntry[]): Blob
{
    const now = new Date();

    const time =
        (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);

    const date =
        (Math.max(0, now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

    const chunks: Uint8Array[] = [];

    const central: Uint8Array[] = [];

    let offset = 0;

    for (const entry of entries)
    {
        // the names are plain ASCII (claim no + slot no)
        const name = new Uint8Array(entry.name.length);

        for (let i = 0; i < entry.name.length; i++)
        {
            name[i] = entry.name.charCodeAt(i) & 0x7F;
        }

        const crc = crc32(entry.data);

        const size = entry.data.length;

        const local = new DataView(new ArrayBuffer(30));

        local.setUint32(0, 0x04034B50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0, true);
        local.setUint16(8, 0, true);
        local.setUint16(10, time, true);
        local.setUint16(12, date, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, size, true);
        local.setUint32(22, size, true);
        local.setUint16(26, name.length, true);
        local.setUint16(28, 0, true);

        const head = new DataView(new ArrayBuffer(46));

        head.setUint32(0, 0x02014B50, true);
        head.setUint16(4, 20, true);
        head.setUint16(6, 20, true);
        head.setUint16(8, 0, true);
        head.setUint16(10, 0, true);
        head.setUint16(12, time, true);
        head.setUint16(14, date, true);
        head.setUint32(16, crc, true);
        head.setUint32(20, size, true);
        head.setUint32(24, size, true);
        head.setUint16(28, name.length, true);
        head.setUint16(30, 0, true);
        head.setUint16(32, 0, true);
        head.setUint16(34, 0, true);
        head.setUint16(36, 0, true);
        head.setUint32(38, 0, true);
        head.setUint32(42, offset, true);

        chunks.push(new Uint8Array(local.buffer), name, entry.data);

        central.push(new Uint8Array(head.buffer), name);

        offset += 30 + name.length + size;
    }

    const centralSize = central.reduce((sum, x) => sum + x.length, 0);

    const end = new DataView(new ArrayBuffer(22));

    end.setUint32(0, 0x06054B50, true);
    end.setUint16(4, 0, true);
    end.setUint16(6, 0, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    end.setUint16(20, 0, true);

    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], { type:'application/zip' });
}
