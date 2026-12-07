# BiasLoop

A classroom prototype for exchanging the right to receive one identified photocard before a shared warehouse ships it. The six claim IDs, holders, wishes and inventory are fictional. Member names identify the sample cards. No organizer or artist is affiliated with this prototype.

**Live project:** https://biasloop-fintech564.vercel.app/

**Repository:** https://github.com/Ruqiwon4ever/BiasLoop-FINTECH564

## Review the submission

Start with the [live project guide](https://biasloop-fintech564.vercel.app/#project). Try the interactive six-claim batch in [Exchange](https://biasloop-fintech564.vercel.app/#exchange), review a shipping lock in [MY BOX](https://biasloop-fintech564.vercel.app/#my-box), and adjust payment and staffing assumptions in [Fan economics](https://biasloop-fintech564.vercel.app/#economics).

The [public evidence page](https://biasloop-fintech564.vercel.app/#network) checks the deployed bytecode and two Base Sepolia receipts without asking the reviewer to connect a wallet. The [public contract](https://sepolia.basescan.org/address/0xa0E19B724FB7f60E18c29Bc5b7fC824330798057) recorded a [rejected settlement](https://sepolia.basescan.org/tx/0x97d22c6ce0c1b259f233a0b1e82539e336bf9bd54abb7504a27fc820601fa474) and a [three-claim settlement](https://sepolia.basescan.org/tx/0x9c02775808b518b1d1d7fbcca837c31cc0e252ffa434b3185c151986a5ca8b76). Its three claims are separate from the fresh six-claim browser exercise. Both use fictional inventory.

## Try the exchange

1. In **Card catalog**, choose a group or search for **S07**. Open NaKyoung’s member page, choose an album item, and open its full preview. The issued item offers **Review exchange claim**; the other references can be saved to the current collector’s owned or wanted list. For a direct route, open **Exchange** and click **Choose wanted card** to select an edition. With the default wishes, compare **Pairs only** (2 of 6) and **Pairs + triples** (5 of 6).
2. Review the three-person loop. Approve as Ari, then use the next-reviewer button to inspect and approve each remaining offer as Bo and Cam. Settle the loop. Claim #002 now belongs to Ari, #003 to Bo and #001 to Cam.
3. Open **MY BOX** as Ari and claim #002. Select **Warehouse**, compare the draft label to the locked recipient, correct the draft if necessary, scan the assigned PC label, verify both checks and record dispatch. The original holder can no longer claim it.
4. To test a failure, use **Exchange → Test contract protections**. The isolated batch records a rejected transaction and the owners before and after. Change a wish to see the matcher recompute.

## Local development

The artist directory includes tripleS, IVE, aespa, NMIXX, TWICE, BABYMONSTER, Hearts2Hearts, ITZY and LE SSERAFIM. Member pages have shareable fragment URLs. The curated album items retain a source record, edition or benefit description and full-front preview. Stickers, postcards and other collectibles are identified separately. Each exchange proposal shows both the offered and requested claim images. Personal binder entries are stored by role on the current device and never issue or transfer an on-chain claim. A catalog listing is no indication of stock.

The Wonyoung cover on the home page opens her IVE catalog. Exchange shows the three classic tripleS example cards with links to their editions. Network & receipts holds the contract, transaction links and transfer history. Album and item previews link to Bias Room sources. Photograph credits are in the footer. The catalog’s retailer, benefit and physical-item filters distinguish album cards, exclusives, postcards and other inclusions. “Unlisted” preserves missing source metadata.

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

The build compiles contracts/BiasLoop.sol with Solidity 0.8.30 and OpenZeppelin ERC-721. It writes the ABI, deployment bytecode, runtime, ethers and browser Ganache bundle to dist. Use **Network & receipts → Start browser EVM** to deploy the contract and six claims to a fresh, isolated Ethereum-compatible chain. Wallet roles can be switched in this classroom mode. Its receipts are temporary. Refreshing starts a fresh browser EVM automatically.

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

Card catalog opens a filterable image archive with internal member and release pages. Each entry credits its source. Four older entries link to the source member index. Owned and wanted marks belong to the active collector's binder on this device. Use Exchange to choose a particular stored copy and a desired edition. In Local walkthrough, a catalog selection can add a simulated copy to the current collector's inventory. Multiple collectors may have different copies of an edition. Only selected, stored copies can be matched. Claims shows the active collector's inventory, while Warehouse sees locked items awaiting dispatch. Adding an item to a binder or a local simulation never issues a public claim. EVM modes operate exclusively on claims issued by the attached contract.

## Member-to-contract walkthrough

Open a member’s card and choose **Try a 3-way swap with this edition**. The browser deploys a fresh private Solidity contract, issues three ERC-721 claims to three test signers and records the exact catalog identifiers on-chain. The selected edition is claim 2, initially offered to Ari. The two companions are selected from different members of the same group, preferring the same release. A clearly identified sticker, print, postcard or other non-photocard can still be saved to the binder. Displayed channel and version labels use catalog evidence, with missing fields marked unlisted.

Each new batch enforces a 48-hour exchange window starting at issuance. Each proposal is valid for just under 24 hours in the UI and ends no later than batch cutoff. A holder may redeem after cutoff. A redemption locks an item immediately. Physical inspection, condition, delivery and after-sales evidence remain warehouse responsibilities.

**Check settlement eligibility** is a read-only EVM call in contract modes. The activity panel distinguishes a failed check, a declined wallet action, a mined revert and a confirmed transaction. The MY BOX receipt list covers the selected role’s actions observed in this session. Browser EVM receipts and addresses are private to that temporary chain. BaseScan links appear only for a loaded Base Sepolia contract or actual public transaction hash. The previous six-claim contract runtime can still be attached and its original proposal deadlines remain in force.


## Classroom walkthrough and public proof

Opening MY BOX starts a fresh browser Ethereum chain and issues six sample claims. Select Ari, Bo and Cam in turn and compare the exact editions before approving. Each holder signs an EIP-712 approval off-chain. The signatures remain in the active browser session. Settle all three together through one relayed settleSigned transaction and inspect the before/after owners. Exchange runs withdrawal, locked-card and duplicate-redemption checks on a separate chain. Local transaction hashes can be inspected inside the application. The shipping demo encrypts a fictional destination in IndexedDB. No address is sent to a warehouse or written to the contract.

The published proof is configured in public/base-proof.json. On Base Sepolia the verifier checks the runtime, receipt statuses, rejected method, and the emitting contract’s Settled event with three matching Transfer events. This supports a wallet forwarding the successful call through a delegation manager. The displayed before-and-after addresses come from those public event logs. A funded test wallet is required only to create a new public example or submit a new transaction.

The proposed revenue is $1.50 per successful participant and optional $100 event sponsorship for sold-out fulfillment or group orders. The default model uses three separate card payments ($1.03 per triple) and $2.27 contribution per fully paid triple. Four events of 50 triples each, including two net $100 sponsorships, leave $4 against the $650 monthly budget. The $240 sponsored contribution is the alternative $0.50 processing target at 50 triples. The calculator also covers a minimum support shift and incremental intake costs for claims that never trade. Payment collection, public paymasters, passkeys and paid USDC top-ups are future features.


## Exchange release

The matcher computes disjoint pairs or three-person cycles from the current issued inventory, offered claims and collectors' edition preferences. Edit wishes and run it again, or reset the private sandbox to restore all six original claims. A previously signed proposal retains its original terms until settlement, withdrawal or expiry. The read-only organizer ledger shows current recipients. The warehouse role can export one row per shipping-locked claim.

The protection lab runs the deployed Solidity bytecode on disposable browser chains. It demonstrates withdrawal, dispatch lock, two conflicting fully approved cycles, an issuer attempting settlement with missing consents and a proposal past its deadline. Each result checks a mined receipt with status zero and compares the inventory immediately before and after rejection. Successful settlements report observed wishlist fulfillment and constant inventory. Avoided purchase cost, service-fee allocation, optional USDC top-ups and the seven-day delivery dispute rule are scenarios. The $3.50 platform share less $0.70 support equals $2.80 contribution per three-party loop. The suggested wallet onboarding and public paymaster are separate from the implemented browser relayer.


### Reviewing this version

Exchange starts with the current collector’s personal decision. Sign the three-way offer as Ari, switch to Dee and complete the independent Dee/Em pair. Returning to Ari restores her original proposal and signature. A change to a shared claim revision invalidates competing offers.

The six-copy browser batch records edition IDs at issuance. The copy-comparison rehearsal uses the same NaKyoung edition for PC-002 and PC-006 with distinct fictional inspection records. Compare them in the wanted-card picker, confirmation and packing views. On the public testnet an inspection requires an independent warehouse record. A reference photograph illustrates the edition.

The warehouse export includes chain, contract, batch, token, intake ID, inspection and claim revisions, recipient and manifest version. Staff select a mock scanned label and reconcile the holder before marking dispatch. The sample address stays on this device. Public transactions expose the wallet, contract and lock. Published explorer links remain accessible when live verification is unavailable.

The economics calculator separates opening stock from new admissions and paid participant slots. Repeat use is optional. Public receipts document the historical testnet contract; the current browser build and automated checks are available from the project guide.

### Reviewing a physical copy and monthly cash

Opening a catalog edition lists its identifiable copies without editing a wishlist. The current copy appears first, including when it has become locked. Only an explicit copy choice changes the preference. The swap confirmation names both IDs, identifies the image as an edition reference, and separates the service fee charged today from off-chain inspection information.

In MY BOX, **Follow a warehouse copy** brings together baseline allocation, session approvals, ownership changes, lock, operator scan and simulated dispatch. Source labels distinguish contract actions and off-chain work. The warehouse can inspect the record even after dispatch clears the queue.

Fan economics models settled triples and separates expected operating balance, outstanding participant fees and month-end cash. The three-unpaid-fee and one-cent-intake presets illustrate different risks. The single-swap collection example is independent.

The project guide links to the paper’s original CI, the current release checks and the historical public proof. Its first-time user test records anonymous, tab-local observations only when a tester or moderator starts a session. Run the browser regression suite after building with `npx playwright install chromium` and `npm run test:ui`.
