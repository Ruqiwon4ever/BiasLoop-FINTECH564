// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

/// @notice A classroom batch of six fictional, pre-inspected physical item IDs.
/// Each deployment is one event. No money, shipping addresses or real orders.
contract BiasLoop is ERC721 {
    enum Status { Absent, Stored, Claimed, Dispatched }
    address public issuer;
    bool public opened;
    address[6] public originalHolders;
    uint64 public swapCutoff;
    uint8 public batchSize;
    mapping(uint256 => string) public catalogId;
    event BatchOpened(uint8 size, uint64 swapCutoff);
    mapping(uint256 => Status) public status;
    mapping(uint256 => uint64) public revision;
    mapping(bytes32 => mapping(address => bool)) public approvedLoop;
    bool private settling;

    event Consented(bytes32 indexed proposal, address indexed holder);
    event Withdrawn(uint256 indexed item, address indexed holder);
    event Settled(bytes32 indexed proposal, uint256[] items);
    event Claimed(uint256 indexed item, address indexed holder);
    event Dispatched(uint256 indexed item);

    constructor() ERC721("BiasLoop demo claim", "LOOP") { issuer = msg.sender; }

    function openBatch(address[6] calldata holders) external {
        _begin(6);
        for (uint256 i; i < 6; ++i) _issue(i, holders[i]);
    }

    function openMemberBatch(address[3] calldata holders, string[3] calldata editions) external {
        _begin(3);
        for (uint256 i; i < 3; ++i) {
            require(bytes(editions[i]).length > 0 && bytes(editions[i]).length <= 64, "edition required");
            for (uint256 j; j < i; ++j)
                require(keccak256(bytes(editions[i])) != keccak256(bytes(editions[j])), "duplicate edition");
            catalogId[i + 1] = editions[i];
            _issue(i, holders[i]);
        }
    }

    function _begin(uint8 size) private {
        require(msg.sender == issuer && !opened, "issuer or already opened");
        opened = true;
        batchSize = size;
        swapCutoff = uint64(block.timestamp + 48 hours);
        emit BatchOpened(size, swapCutoff);
    }

    function _issue(uint256 index, address holder) private {
        require(holder != address(0), "zero holder");
        for (uint256 j; j < index; ++j) require(originalHolders[j] != holder, "duplicate holder");
        uint256 item = index + 1;
        originalHolders[index] = holder;
        status[item] = Status.Stored;
        revision[item] = 1;
        _mint(holder, item);
    }

    function proposalKey(uint256[] calldata items, uint64[] calldata versions, uint64 deadline)
        public view returns (bytes32)
    {
        return keccak256(abi.encode(block.chainid, address(this), items, versions, deadline));
    }

    function _owners(uint256[] calldata items, uint64[] calldata versions, uint64 deadline)
        internal view returns (address[] memory holders)
    {
        uint256 n = items.length;
        require((n == 2 || n == 3) && versions.length == n, "loop length");
        require(opened && block.timestamp < swapCutoff && deadline <= swapCutoff, "swap window closed");
        require(block.timestamp < deadline && deadline <= block.timestamp + 1 days, "deadline");
        holders = new address[](n);
        for (uint256 i; i < n; ++i) {
            require(status[items[i]] == Status.Stored && revision[items[i]] == versions[i], "item changed");
            holders[i] = ownerOf(items[i]);
            for (uint256 j; j < i; ++j) require(holders[i] != holders[j], "duplicate participant");
        }
    }

    function consent(uint256[] calldata items, uint64[] calldata versions, uint64 deadline) external {
        address[] memory holders = _owners(items, versions, deadline);
        bool member;
        for (uint256 i; i < holders.length; ++i) if (holders[i] == msg.sender) member = true;
        require(member, "holder only");
        bytes32 key = proposalKey(items, versions, deadline);
        approvedLoop[key][msg.sender] = true;
        emit Consented(key, msg.sender);
    }

    function withdraw(uint256 item) external {
        require(status[item] == Status.Stored && ownerOf(item) == msg.sender, "holder only");
        ++revision[item]; // Invalidate every outstanding consent for this item.
        emit Withdrawn(item, msg.sender);
    }

    function settle(uint256[] calldata items, uint64[] calldata versions, uint64 deadline) external {
        address[] memory holders = _owners(items, versions, deadline);
        bytes32 key = proposalKey(items, versions, deadline);
        uint256 n = items.length;
        for (uint256 i; i < n; ++i) require(approvedLoop[key][holders[i]], "missing consent");
        settling = true;
        for (uint256 i; i < n; ++i) {
            ++revision[items[i]];
            _transfer(holders[i], holders[(i + n - 1) % n], items[i]);
        }
        settling = false;
        emit Settled(key, items);
    }

    function claim(uint256 item) external {
        require(status[item] == Status.Stored && ownerOf(item) == msg.sender, "unavailable");
        status[item] = Status.Claimed;
        ++revision[item];
        emit Claimed(item, msg.sender);
    }

    function dispatch(uint256 item) external {
        require(msg.sender == issuer && status[item] == Status.Claimed, "not dispatchable");
        status[item] = Status.Dispatched;
        emit Dispatched(item);
    }

    // Even an approved ERC-721 operator cannot bypass the consent or claim rules.
    function _update(address to, uint256 item, address auth) internal override returns (address) {
        require(_ownerOf(item) == address(0) || settling, "use a consented swap");
        return super._update(to, item, auth);
    }
}
