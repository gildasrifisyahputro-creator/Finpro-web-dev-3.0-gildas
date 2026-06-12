import { ethers } from "ethers";
import contractJson from "../contracts/DisasterReliefChain.json";

export const CONTRACT_ADDRESS = "0xb22aeD7aEEAa74f0B5B37DE5740CCfbD3855437a";

export const CONTRACT_ABI = contractJson.abi as ethers.InterfaceAbi;

export const getContract = async (signerOrProvider: ethers.Signer | ethers.Provider) => {
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signerOrProvider);
};