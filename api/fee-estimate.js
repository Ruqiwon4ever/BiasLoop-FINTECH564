const {Interface,formatEther}=require('ethers');
const oracle=new Interface(['function getL1FeeUpperBound(uint256) view returns (uint256)']);
const base='https://mainnet.base.org';
async function request(url,method,params=[]){
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('RPC unavailable.');
  const result=await response.json();if(!/^0x[0-9a-f]+$/i.test(result.result||''))throw Error('Invalid RPC response.');
  return BigInt(result.result);
}
async function usd(){
  try{const response=await fetch('https://api.coinbase.com/v2/prices/ETH-USD/spot',{signal:AbortSignal.timeout(4500)});const n=Number((await response.json()).data.amount);return Number.isFinite(n)&&n>0?n:null;}catch{return null;}
}
module.exports=async(req,res)=>{
  if(req.method!=='GET')return res.status(405).end();
  try{
    const [ethPrice,basePrice,dataFee,spot]=await Promise.all([
      request('https://ethereum-rpc.publicnode.com','eth_gasPrice'),request(base,'eth_gasPrice'),
      request(base,'eth_call',[{to:'0x420000000000000000000000000000000000000F',data:oracle.encodeFunctionData('getL1FeeUpperBound',[400])},'latest']),usd()
    ]);
    res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=60');
    return res.status(200).json({ethereum:formatEther(ethPrice*100000n),base:formatEther(basePrice*100000n+dataFee),usd:spot,at:new Date().toISOString()});
  }catch{return res.status(503).json({error:'Live network fee estimates are unavailable.'});}
};
