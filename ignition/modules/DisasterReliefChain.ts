import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const DisasterReliefChainModule = buildModule("DisasterReliefChainModule", (m) => {
  // Men-deploy smart contract DisasterReliefChain
  const disasterReliefChain = m.contract("DisasterReliefChain");

  return { disasterReliefChain };
});

export default DisasterReliefChainModule;