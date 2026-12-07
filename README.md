# BiasLoop

A classroom prototype for exchanging the right to receive one identified photocard before a shared warehouse ships it. The six claim IDs, holders, wishes and inventory are fictional. Member names identify the sample cards. No organizer or artist is affiliated with this prototype.

**Live project:** https://biasloop-fintech564.vercel.app/

**Repository:** https://github.com/Ruqiwon4ever/BiasLoop-FINTECH564

The production build passed eight model and archive checks and one Solidity/EVM integration test. The browser EVM was also used from the public website to obtain three approvals, atomically settle claims #001–#003, claim #001 as its new holder, and mark it dispatched as the warehouse. Public Base Sepolia mode is available for a funded test wallet; the classroom verification used the isolated browser chain.

## Try the exchange

1. In **Card catalog**, choose a group or search for **S07**. Open NaKyoung’s member page, choose an album item, and open its full preview. The issued item offers **Review exchange claim**; the other references can be saved to the current collector’s owned or wanted list. For a direct route, open **Exchange** and click **Choose wanted card** to select an edition. With the default wishes, compare **Pairs only** (2 of 6) and **Pairs + triples** (5 of 6).
2. Review the three-person loop. Choose Ari, Bo, and Cam in the role selector, approving once as each. Settle the loop. Claim #002 now belongs to Ari, #003 to Bo and #001 to Cam.
3. Open **Claims & dispatch** as Ari and claim #002. Select **Warehouse** to dispatch it. The original holder can no longer claim it.
4. To test a failure, reset under **Network & receipts**. Approve a proposal, withdraw as one of its holders, and review the inventory. No card moves. Change a wish to see the matcher recompute.

## Local development

The artist directory includes tripleS, IVE, aespa, NMIXX, TWICE, BABYMONSTER, Hearts2Hearts, ITZY and LE SSERAFIM. Member pages have shareable fragment URLs. The curated album items retain a source record, edition or benefit description and full-front preview. Stickers, postcards and other collectibles are identified separately. Each exchange proposal shows both the offered and requested claim images. Personal binder entries are stored by role on the current device and never issue or transfer an on-chain claim. A catalog listing is no indication of stock.

The cover uses Robbie Klinkenberg’s Wonyoung concert photograph from Amsterdam. Six tripleS member reference portraits are by K-POPIT. Each image has a source and licence in the site’s photo credits and in `public/art.js`. The build caches all seven images from Wikimedia Commons. The individual portraits illustrate the fictional demo collection. Fan economics includes the Momo photobook example and an adjustable-price IVE group order example.

Node 22 LTS and npm with registry access for the full EVM build. The local walkthrough runs without packages.

```sh
node --test tests/model.test.cjs
node scripts/serve.cjs
```

Open http://localhost:4173. For the Solidity build and EVM integration test:

```sh
npm install
npm run test:evm
npm start
```

The build compiles contracts/BiasLoop.sol with Solidity 0.8.30 and OpenZeppelin ERC-721. It writes the ABI, deployment bytecode, runtime, ethers and browser Ganache bundle to dist. Use **Network & receipts → Start browser EVM** to deploy the contract and six claims to a fresh, isolated Ethereum-compatible chain. Wallet roles can be switched in this classroom mode. Its receipts are temporary. Refreshing opens the local walkthrough again.

## Public deployment

1. Push the repository contents to a GitHub repository. Include contracts, scripts, public, tests, package.json and vercel.json at its root.
2. Import the repository into Vercel. Root directory is the repository root. Use framework **Other** and output **dist**. vercel.json sets the build command to run both the model tests and the EVM integration test, compiling the Solidity contract along the way. No API key, private key or database environment variable is needed.
3. Confirm the production URL works while signed out. Check both the default walkthrough and browser EVM. A successful web deployment alone does not create a public blockchain contract.
4. For a public contract, connect an Ethereum wallet on **Base Sepolia (84532)** with test ETH. Choose **Deploy contract** and then issue to six distinct test holder addresses. One deployment represents a single six-card batch. Only the deployer can issue once and later dispatch. Retain the contract address.
5. Each participant can load the contract or use the same URL with `?contract=0x...`. Review the loop, copy the proposal link, and share it with its other owners to approve the exact same card IDs, revisions and deadline. Public testnet actions require the corresponding wallet and test gas. The final transaction can be relayed by any signer after all approvals.
6. Verify the three owners and the transaction receipt on the explorer. The browser session log lists locally submitted actions. The contract events supply the public history. Enter the **production Vercel URL** in Canvas Deployment. Include the verified GitHub and production URLs in the independently written paper.

## Architecture and boundaries

- The matcher searches two- and three-card cycles and selects a disjoint set covering the largest number of holders in the six-person batch. Each role prefers one exact variant. A simulated warehouse stores the already verified inventory.
- The app keeps wishes in the browser; on a public network the shared proposal specifies the exact offered and requested items. There is no shared production wish-list database. The project has no real customer addresses, checkout, bank accounts, escrow, lottery, or physical delivery integration.
- Contract storage records the issuer, original/current holders, item state and revision. The chain, contract address, ordered items, revisions and expiry bind each consent. The contract checks all consents before rotating ownership in one transaction. Revision changes invalidate older consents. Restricted ERC-721 transfers, one-time claim locks and one-time dispatch enforce the physical workflow.
- A production organizer would also need a private order and shipping system to verify eligibility, inventory and final delivery. A recorded dispatch is an issuer attestation.
- Local walkthrough confirmations simulate permission. Public testnet confirmations are wallet transactions. Browser EVM runs the same Solidity bytecode using generated local test accounts.

## Browse and select a card

Card catalog opens a filterable image archive with internal member and release pages. Each entry credits its source. Four older entries link to the source member index. Owned and wanted marks belong to the active collector's binder on this device. Use Exchange to choose a particular stored copy and a desired edition. In Local walkthrough, a catalog selection can add a simulated copy to the current collector's inventory. Multiple collectors may have different copies of an edition. Only selected, stored copies can be matched. Claims shows the active collector's inventory, while Warehouse sees locked items awaiting dispatch. Adding an item to a binder or a local simulation never issues a public claim. Browser EVM and Base Sepolia operate exclusively on the six issued contract claims.
