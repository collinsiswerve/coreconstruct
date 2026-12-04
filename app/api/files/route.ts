import { PDFDocument } from 'pdf-lib';
import { env } from 'cloudflare:workers';
import { DomainError } from '../../../lib/domain';
import { catchResponse,context,database,digest,json,requireOrigin } from '../../../lib/server';
import { detailDefaults,enabled,get,locationEvidence } from '../../../lib/suite';
import { detectUploadContent } from '../../../lib/upload-content';
import { assertDocumentAccess, assertDocumentType, fileDocumentSection } from '../../../lib/project-documents';
import { roleFor } from '../../../lib/security';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{requireOrigin(request);const length=Number(request.headers.get('content-length')||0);if(length>9*1024*1024)throw new DomainError('File exceeds the 8 MB pilot upload limit.',413);const ctx=await context(request);if(!env.BUCKET)throw new DomainError('Private file storage is unavailable.',503);const form=await request.formData(),file=form.get('file'),projectId=String(form.get('projectId')||''),category=String(form.get('category')||'');if(!(file instanceof File)||file.size===0||file.size>8*1024*1024)throw new DomainError('Choose a file between 1 byte and 8 MB.');
 const role=roleFor(ctx.actor,projectId||undefined), documentSection=fileDocumentSection(category);if(category==='branding'){if(role!=='admin'||projectId)throw new DomainError('Firm branding uploads require the principal.',403);}else{get(ctx.state.projects,projectId,'Project');if(['client','finance','accounts'].includes(role))throw new DomainError('Your project role cannot upload site records.',403);if(documentSection)assertDocumentAccess(role,documentSection,true);if(!documentSection&&!['drawing','media','offload','delivery-note','invoice','decision','receipt'].includes(category))throw new DomainError('Choose a supported evidence category.');if(category==='media'&&!enabled(ctx.state,projectId,'portal'))throw new DomainError('Site evidence is disabled.',403);if(category==='receipt'&&!['admin','pm','foreman'].includes(role))throw new DomainError('Receipt uploads require site or office access.',403);if(category==='drawing'&&(!['admin','pm','architect'].includes(role)||!enabled(ctx.state,projectId,'design')))throw new DomainError('Drawing uploads are not permitted.',403);if(['offload','delivery-note','invoice'].includes(category)&&(!['admin','pm','foreman'].includes(role)||!enabled(ctx.state,projectId,'materials')))throw new DomainError('Material evidence uploads are not permitted.',403);if(['decision','invoice'].includes(category)&&!['admin','pm'].includes(role))throw new DomainError('This evidence requires office access.',403);}
 const bytes=await file.arrayBuffer(),type=detectUploadContent(new Uint8Array(bytes),file.name,file.type);if(documentSection)assertDocumentType(documentSection,type);else if(!['application/pdf','image/jpeg','image/png','image/webp','video/mp4'].includes(type))throw new DomainError('Use PDF, JPEG, PNG, WebP or a short MP4 clip for this evidence.');if(category==='drawing'&&type!=='application/pdf'&&!type.startsWith('image/'))throw new DomainError('Use a PDF or image for a drawing or drawing set.');if(['branding','offload'].includes(category)&&!type.startsWith('image/'))throw new DomainError('Choose an image for this evidence.');if(category==='branding'&&type==='image/webp')throw new DomainError('Use JPEG or PNG for a logo so it can be embedded in receipts.');
 if(category==='media'&&!type.startsWith('image/')&&type!=='video/mp4')throw new DomainError('Site media must be an image or short MP4.');
 if(type==='application/pdf'){try{const pdf=await PDFDocument.load(bytes,{ignoreEncryption:false});if(pdf.getPageCount()>80)throw new Error('Too many pages');}catch{throw new DomainError('Use a readable, unencrypted PDF with no more than 80 pages.');}}
 const uploadKey=String(form.get('uploadKey')||'');
 if(uploadKey&&!/^[a-zA-Z0-9-]{8,100}\.[a-zA-Z]{1,30}$/.test(uploadKey))throw new DomainError('Invalid evidence upload identifier.');
 const at=new Date().toISOString(),details=ctx.state.suite.projectDetails[projectId]||detailDefaults();
 let supplied:unknown={};try{supplied=JSON.parse(String(form.get('location')||'{}'));}catch{throw new DomainError('Invalid location evidence.');}
 const organizationId=ctx.actor.organizationId, name=file.name.slice(0,180), hash=await digest(bytes);
 const id=uploadKey
   ? await digest(JSON.stringify([organizationId,ctx.actor.id,uploadKey,projectId,category,name,hash,supplied]))
   : crypto.randomUUID();
 const key=organizationId+'/'+id;
 const db=database();
 const findUpload=()=>db.prepare('SELECT location FROM files WHERE id=? AND organization_id=?').bind(id,organizationId).first<{location:string}>();
 const previous=uploadKey?await findUpload():null;
 if(previous)return json({file:{id,name,contentType:type,size:file.size,location:JSON.parse(previous.location)}});
 const location=locationEvidence(details,supplied,at);
 await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:type},customMetadata:{organizationId:ctx.actor.organizationId,fileId:id}});
 try{
   const result=await db.prepare('INSERT INTO files (id,organization_id,project_id,category,name,content_type,size,sha256,uploaded_by,uploaded_at,location) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id,organizationId,projectId,category,name,type,file.size,hash,ctx.actor.id,at,JSON.stringify(location)).run();
   if(result.meta.changes!==1){
     const stored=await findUpload();
     if(!stored)throw new DomainError('Evidence upload could not be confirmed.',503);
     return json({file:{id,name,contentType:type,size:file.size,location:JSON.parse(stored.location)}});
   }
 }catch(e){
   // A second request may already have committed this upload.
   if(!uploadKey)await env.BUCKET.delete(key);
   throw e;
 }
 return json({file:{id,name,contentType:type,size:file.size,location}});
 }catch(e){return catchResponse(e);}}
