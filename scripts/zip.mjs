import {deflateRawSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
// Reproducible classic ZIP for a small allowlist of public release files.
function crc32(data){
  let n=-1
  for(const byte of data){
    n^=byte
    for(let i=0;i<8;i++)n=n&1?(n>>>1)^0xedb88320:n>>>1
  }
  return (n^-1)>>>0
}
export function archive(root,files){
  const blocks=[],catalog=[]
  let offset=0
  for(const file of [...files].sort()){
    if(!/^[a-zA-Z0-9._/-]+$/.test(file)||file.includes('..')||file.startsWith('/'))throw Error('Bad archive path')
    const name=Buffer.from(file)
    const raw=readFileSync(root+'/'+file)
    const data=deflateRawSync(raw,{level:9})
    const meta=Buffer.alloc(26)
    meta.writeUInt16LE(20,0)
    meta.writeUInt16LE(8,4)
    meta.writeUInt16LE(0x5c21,8)
    meta.writeUInt32LE(crc32(raw),10)
    meta.writeUInt32LE(data.length,14)
    meta.writeUInt32LE(raw.length,18)
    meta.writeUInt16LE(name.length,22)
    const h=Buffer.alloc(30)
    h.writeUInt32LE(0x04034b50)
    meta.copy(h,4)
    const c=Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50)
    c.writeUInt16LE(20,4)
    meta.copy(c,6)
    c.writeUInt32LE(offset,42)
    blocks.push(h,name,data)
    catalog.push(c,name)
    offset+=h.length+name.length+data.length
  }
  const end=Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(files.length,8)
  end.writeUInt16LE(files.length,10)
  end.writeUInt32LE(catalog.reduce((a,b)=>a+b.length,0),12)
  end.writeUInt32LE(offset,16)
  return Buffer.concat([...blocks,...catalog,end])
}
