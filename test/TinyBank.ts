import hre from "hardhat";
import { expect } from "chai";
import { DECIMALS, MINTING_AMOUNT } from "./constant";
import { MyToken, TinyBank } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("TinyBank", () => {
  let signers: HardhatEthersSigner[];
  let myTokenC: MyToken;
  let tinyBankC: TinyBank;
  let managers: HardhatEthersSigner[];
  beforeEach(async () => {
    signers = await hre.ethers.getSigners();
    myTokenC = await hre.ethers.deployContract("MyToken", [
      "MyToken",
      "MT",
      DECIMALS,
      MINTING_AMOUNT,
    ]);
    tinyBankC = await hre.ethers.deployContract("TinyBank", [
      await myTokenC.getAddress(),
    ]);

    await myTokenC.setManager(tinyBankC.getAddress());

    const manager0 = signers[0];
    const manager1 = signers[2];
    const manager2 = signers[4];
    managers = [manager0, manager1, manager2];

    for (let i = 0; i < managers.length; i++) {
      await tinyBankC.addManager(managers[i].address);
    }
  });
  describe("Initialized state check", () => {
    it("should return totalStaked 0", async () => {
      expect(await tinyBankC.totalStaked()).equal(0);
    });
    it("should return staked 0 amount of signer0", async () => {
      const signer0 = signers[0];
      expect(await tinyBankC.staked(signer0.address)).equal(0);
    });
  });

  describe("Staking", async () => {
    it("should return staked amount", async () => {
      const signer0 = signers[0];
      const stakingAmount = hre.ethers.parseUnits("50", DECIMALS);
      await myTokenC.approve(await tinyBankC.getAddress(), stakingAmount);
      await tinyBankC.stake(stakingAmount);
      expect(await tinyBankC.staked(signer0.address)).equal(stakingAmount);
      expect(await tinyBankC.totalStaked()).equal(stakingAmount);
      expect(await myTokenC.balanceOf(tinyBankC)).equal(
        await tinyBankC.totalStaked()
      );
    });
  });
  describe("Withdraw", async () => {
    it("should return 0 staked after withdrawing total token", async () => {
      const signer0 = signers[0];
      const stakingAmount = hre.ethers.parseUnits("50", DECIMALS);
      await myTokenC.approve(await tinyBankC.getAddress(), stakingAmount);
      await tinyBankC.stake(stakingAmount);
      await tinyBankC.withdraw(stakingAmount);
      expect(await tinyBankC.staked(signer0.address)).equal(0);
    });
  });
  describe("reward", () => {
    it("should reward 1MT every blocks", async () => {
      const signer0 = signers[0];
      const stakingAmount = hre.ethers.parseUnits("50", DECIMALS);
      await myTokenC.approve(await tinyBankC.getAddress(), stakingAmount);
      await tinyBankC.stake(stakingAmount);

      const BLOCKS = 5n;
      const transferAmount = hre.ethers.parseUnits("1", DECIMALS);
      for (var i = 0; i < BLOCKS; i++) {
        await myTokenC.transfer(transferAmount, signer0.address);
      }

      await tinyBankC.withdraw(stakingAmount);
      expect(await myTokenC.balanceOf(signer0.address)).equal(
        hre.ethers.parseUnits((BLOCKS + MINTING_AMOUNT + 1n).toString())
      );
    });
  });

  describe("multi manager", async () => {
    it("should revert confirm() if caller is not a manager", async () => {
      const nonManagerSigner = signers[1];
      await expect(
        tinyBankC.connect(nonManagerSigner).confirm()
      ).to.be.revertedWith("You are not a manager");
    });

    it("should allow a registered manager to confirm", async () => {
      await expect(tinyBankC.connect(managers[0]).confirm()).to.not.be.reverted;
    });

    it("should revert setRewardPerBlock() unless all managers confirmed", async () => {
      await tinyBankC.connect(managers[0]).confirm();
      await tinyBankC.connect(managers[1]).confirm();

      const rewardToChange = hre.ethers.parseUnits("100", DECIMALS);
      await expect(
        tinyBankC.connect(managers[2]).setRewardPerBlock(rewardToChange)
      ).to.be.revertedWith("Not all confirmed yet");
    });

    it("should change rewardPerBlock when all managers confirm", async () => {
      for (let i = 0; i < managers.length; i++) {
        await tinyBankC.connect(managers[i]).confirm();
      }
      const rewardToChange = hre.ethers.parseUnits("100", DECIMALS);
      await expect(
        tinyBankC.connect(managers[0]).setRewardPerBlock(rewardToChange)
      ).to.not.be.reverted;
      expect(await tinyBankC.rewardPerBlock()).to.equal(rewardToChange);
    });

    it("should require re-confirmation for subsequent setRewardPerBlock after a successful call", async () => {
      for (let i = 0; i < managers.length; i++) {
        await tinyBankC.connect(managers[i]).confirm();
      }
      const rewardToChange1 = hre.ethers.parseUnits("100", DECIMALS);
      await tinyBankC.connect(managers[0]).setRewardPerBlock(rewardToChange1);

      const rewardToChange2 = hre.ethers.parseUnits("200", DECIMALS);
      await expect(
        tinyBankC.connect(managers[0]).setRewardPerBlock(rewardToChange2)
      ).to.be.revertedWith("Not all confirmed yet");
    });
  });
});
