const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', fs.existsSync(path.join(__dirname,'../dist/index.html')) ? 'dist':'public');
const mime = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.sol':'text/plain'};
http.createServer((req,res)=>{
  let file;
  try { file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname)); }
  catch { res.writeHead(400).end(); return; }
  if(file===root) file=path.join(root,'index.html');
  if(!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404).end(); return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('Serving '+root+' on localhost:'+(process.env.PORT||4173)));
