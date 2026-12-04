import type {DocNode} from './types';
type Attachment={name?:string;url?:string;originalUrl?:string;previewUrl?:string;width?:number;height?:number};
/** Source image galleries reference attachment IDs, not URLs. */
export function normalizeDocument(doc:DocNode,attachments:Attachment[]=[]):DocNode{
 const visit=(node:DocNode):DocNode=>{
  if(node.type==='image'&&Array.isArray(node.attrs?.images)){
   const images=(node.attrs.images as {image?:string}[]).map(item=>{
    const file=attachments.find(a=>a.name===item.image);if(!file)return null;
    const path=file.originalUrl||file.url||file.previewUrl;if(!path)return null;
    const src=new URL(path,'https://ranobelib.me').href;if(!src.startsWith('https://'))return null;
    return {type:'image',attrs:{src,width:file.width,height:file.height,alt:node.attrs?.description||'Иллюстрация к главе'}} as DocNode;
   }).filter((n):n is DocNode=>n!==null);
   return {type:'doc',content:images};
  }
  return {...node,...(node.content?{content:node.content.map(visit)}:{})};
 };
 return visit(doc);
}
