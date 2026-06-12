// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract DisasterReliefChain {
    address public owner;
    uint256 public packageCount;

    enum Status { Created, InTransit, Delivered }

    struct AidPackage {
        uint256 id;
        string disasterName;
        string destination;
        uint256 amount;
        string description;
        Status status;
        uint256 timestamp;
    }

    mapping(uint256 => AidPackage) public aidPackages;

    event AidCreated(uint256 indexed id, string disasterName, string destination, uint256 amount);
    event StatusUpdated(uint256 indexed id, Status newStatus);

    constructor() {
        owner = msg.sender;
    }

    function createAidPackage(string memory _disasterName, string memory _destination, uint256 _amount, string memory _description) public {
        require(msg.sender == owner, "Only admin");
        packageCount++;
        aidPackages[packageCount] = AidPackage(packageCount, _disasterName, _destination, _amount, _description, Status.Created, block.timestamp);
        emit AidCreated(packageCount, _disasterName, _destination, _amount);
    }

    function updateStatus(uint256 _id, Status _newStatus) public {
        require(msg.sender == owner, "Only admin");
        aidPackages[_id].status = _newStatus;
        emit StatusUpdated(_id, _newStatus);
    }

    function getAllPackages() public view returns (AidPackage[] memory) {
        AidPackage[] memory packages = new AidPackage[](packageCount);
        for (uint256 i = 1; i <= packageCount; i++) {
            packages[i - 1] = aidPackages[i];
        }
        return packages;
    }
}