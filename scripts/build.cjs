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
fs.copyFileSync(path.join(root,'contracts/BiasLoop.sol'), path.join(out,'BiasLoop.sol'));
fs.writeFileSync(path.join(out,'contract.json'), JSON.stringify({
  abi: contract.abi, bytecode: '0x' + contract.evm.bytecode.object,
  runtime: '0x' + contract.evm.deployedBytecode.object
}));
fs.copyFileSync(path.join(root,'node_modules/ethers/dist/ethers.umd.min.js'), path.join(out,'ethers.js'));
fs.copyFileSync(path.join(root,'node_modules/ganache/dist/web/ganache.min.js'), path.join(out,'ganache.js'));
console.log('Built public interface, Solidity artifact, and browser EVM.');
