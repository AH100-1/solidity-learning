// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface IMyToken {
    function transfer(uint256 amount, address to) external;

    function transferFrom(address from, address to, uint256 amount) external;

    function mint(uint256 amount, address owner) external;
}

contract TinyBank {
    event Staked(address from, uint256 amount);
    event Withdraw(uint256 amount, address to);

    IMyToken public stakingToken;

    mapping(address => uint256) public lastClaimedBlock;

    uint256 defaultRewardPerBlock = 1 * 10 ** 18;
    uint256 public rewardPerBlock;

    mapping(address => uint256) public staked;
    uint256 public totalStaked;

    constructor(IMyToken _stakingToken) {
        stakingToken = _stakingToken;
        rewardPerBlock = defaultRewardPerBlock;
    }

    function setRewardPerBlock(uint256 _amount) external {
        rewardPerBlock = _amount;
    }

    function stake(uint256 _amount) external {
        require(_amount >= 0, "cannot stake 0 amount");
        if (staked[msg.sender] > 0) {
            uint256 blocks = block.number - lastClaimedBlock[msg.sender];
            uint256 reward = (blocks * rewardPerBlock * staked[msg.sender]) /
                totalStaked;
            stakingToken.mint(reward, msg.sender);
        }
        lastClaimedBlock[msg.sender] = block.number;

        stakingToken.transferFrom(msg.sender, address(this), _amount);
        staked[msg.sender] += _amount;
        totalStaked += _amount;
        emit Staked(msg.sender, _amount);
    }

    function withdraw(uint256 _amount) external {
        require(staked[msg.sender] >= _amount, "insufficient staked token");
        if (staked[msg.sender] > 0) {
            uint256 blocks = block.number - lastClaimedBlock[msg.sender];
            uint256 reward = (blocks * rewardPerBlock * staked[msg.sender]) /
                totalStaked;
            stakingToken.mint(reward, msg.sender);
        }
        lastClaimedBlock[msg.sender] = block.number;

        stakingToken.transfer(_amount, msg.sender);
        staked[msg.sender] -= _amount;
        totalStaked -= _amount;
        emit Withdraw(_amount, msg.sender);
    }
}
