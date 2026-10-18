export function productImageURL(value:unknown){
 try{const url=new URL(String(value));return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(url.hostname==='m.media-amazon.com'||url.hostname.endsWith('.ssl-images-amazon.com')||url.hostname==='i.ebayimg.com')?url.href.slice(0,2048):null}catch{return null}
}
