const fs = require('node:fs');
const path = require('node:path');
const solc = require('solc');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const source = fs.readFileSync(path.join(root, 'contracts/BiasLoop.sol'), 'utf8');
const input = {
  language: 'Solidity', sources: { 'BiasLoop.sol': { content: source } },
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'shanghai',
    outputSelection: { '*': { '*': ['abi','evm.bytecode.object','evm.deployedBytecode.object'] } } }
};
const result = JSON.parse(solc.compile(JSON.stringify(input), { import: (name) => {
  try { return { contents: fs.readFileSync(require.resolve(name, {paths:[root]}), 'utf8') }; }
  catch { return { error: 'Unknown Solidity import ' + name }; }
}}));
for (const error of result.errors || []) {
  console.error(error.formattedMessage);
  if (error.severity === 'error') process.exitCode = 1;
}
if (process.exitCode) process.exit(process.exitCode);
const contract = result.contracts['BiasLoop.sol'].BiasLoop;
fs.mkdirSync(out, {recursive:true});
fs.cpSync(path.join(root,'public'), out, {recursive:true});
// A file-upload deployment can supply the same provenance as a Git-triggered build.
const provenancePath=path.join(root,'.build-release.json');
const provenance=fs.existsSync(provenancePath)?JSON.parse(fs.readFileSync(provenancePath,'utf8')):{};
const sha=provenance.sha || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '';
const run=String(provenance.run || process.env.GITHUB_RUN_ID || '');
if (/^[a-f0-9]{40}$/.test(sha)) {
  const project='https://github.com/Ruqiwon4ever/BiasLoop-FINTECH564';
  const checks=/^[0-9]+$/.test(run)?project+'/actions/runs/'+run:project+'/commit/'+sha+'/checks';
  const page=path.join(out,'index.html');
  const html=fs.readFileSync(page,'utf8')
    .replace('<span id="releaseVersion"></span>','<span id="releaseVersion">· '+sha.slice(0,7)+'</span>')
    .replace('Build provenance is included with the published release.',
      '<a target="_blank" rel="noreferrer" href="'+project+'/tree/'+sha+'">Release source ↗</a> · <a target="_blank" rel="noreferrer" href="'+checks+'">Checks for this release ↗</a>');
  fs.writeFileSync(page,html);
}
fs.copyFileSync(path.join(root,'contracts/BiasLoop.sol'), path.join(out,'BiasLoop.sol'));
fs.writeFileSync(path.join(out,'contract.json'), JSON.stringify({
  abi: contract.abi, bytecode: '0x' + contract.evm.bytecode.object,
  runtime: '0x' + contract.evm.deployedBytecode.object
}));
fs.copyFileSync(path.join(root,'node_modules/ethers/dist/ethers.umd.min.js'), path.join(out,'ethers.js'));
fs.copyFileSync(path.join(root,'node_modules/ganache/dist/web/ganache.min.js'), path.join(out,'ganache.js'));
console.log('Built public interface, Solidity artifact, and browser EVM.');
