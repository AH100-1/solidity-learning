import hre from "hardhat";
import { NativeBank } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";

describe("NativeBank", () => {
  let signers: HardhatEthersSigner[];
  let NativeBankC: NativeBank;

  beforeEach("Deploy NativeBank contract", async () => {
    signers = await hre.ethers.getSigners();
    NativeBankC = await hre.ethers.deployContract("NativeBank");
  });

  it("should send native token to contract", async () => {
    const staker = signers[0];

    const tx = {
      from: staker.address,
      to: await NativeBankC.getAddress(),
      value: hre.ethers.parseEther("1"),
    };
    const txResp = await staker.sendTransaction(tx);
    await txResp.wait();
    console.log(
      await hre.ethers.provider.getBalance(await NativeBankC.getAddress())
    );
    console.log(await NativeBankC.balanceOf(staker.address));
  });

  it("Should withdraw all the tokens", async () => {
    const staker = signers[0];
    const stakingAmount = hre.ethers.parseEther("10");
    const tx = {
      from: staker,
      to: NativeBankC.getAddress(),
      value: stakingAmount,
    };
    const sentTx = await staker.sendTransaction(tx);
    sentTx.wait();
    expect(await NativeBankC.balanceOf(staker.address)).equal(stakingAmount);

    await NativeBankC.withdraw();
    expect(await NativeBankC.balanceOf(staker.address)).equal(0n);
  });
});
