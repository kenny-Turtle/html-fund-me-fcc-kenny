import { ethers } from "./ethers-5.6.esm.min.js";
import { abi, contractAddress } from "./constants.js";

// 1.页面元素获取
const connectWalletBtn = document.getElementById("connectWalletBtn");
const accountDisplay = document.getElementById("accountDisplay");
const ethAmountInput = document.getElementById("ethAmountInput");
const fundBtn = document.getElementById("fundBtn");
const withdrawBtn = document.getElementById("withdrawBtn");
const txStatus = document.getElementById("txStatus");
const getBalanceBtn = document.getElementById("getBalanceBtn");
const contractBalance = document.getElementById("contractBalance");

// 2.合约配置
// 替换为你的合约地址和ABI
const CONTRACT_ADDRESS = contractAddress;
const CONTRACT_ABI = abi;

// 新增：全局变量存储当前连接的账户地址
let currentAccount = null;

// 3. 初始化检查（是否安装MetaMask)
if (!window.ethereum) {
  alert("请安装MetaMask以使用此应用程序");
  txStatus.innerText = "MetaMask未检测到";
} else {
  // 新增：页面加载时自动检测已授权的账户
  checkAuthorizedAccount();
  // 新增：监听MetaMask账户切换事件
  window.ethereum.on("accountsChanged", handleAccountsChange);
  // 新增：监听MetaMask网络切换事件
  window.ethereum.on("chainChanged", () => window.location.reload());
}

// 新增：检查已授权的账户（页面加载时执行）
async function checkAuthorizedAccount() {
  try {
    // 用eth_accounts（无弹窗）获取已授权账户，而非eth_requestAccounts（弹框确认）
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    if (accounts.length > 0) {
      currentAccount = accounts[0];
      const shortAccount =
        currentAccount.slice(0, 6) + "..." + currentAccount.slice(-4);
      accountDisplay.innerText = `已连接账户: ${shortAccount}`;
      txStatus.innerText = "钱包已连接";
    } else {
      accountDisplay.innerText = "未连接账户";
      txStatus.innerText = "请连接MetaMask钱包";
    }
  } catch (error) {
    console.log("检查已授权账户失败:", error);
  }
}

// 新增：处理账户切换事件
function handleAccountsChange(account) {
  if (account.length > 0) {
    // 切换到新账户
    currentAccount = account[0];
    const shortAccount =
      currentAccount.slice(0, 6) + "..." + currentAccount.slice(-4);
    accountDisplay.innerText = `已连接账户: ${shortAccount}`;
    txStatus.innerText = "钱包账户已切换";
  } else {
    // 账户被断开授权
    currentAccount = null;
    accountDisplay.innerText = "未连接账户";
    txStatus.innerText = "钱包账户已断开授权";
  }
}

// 4. 连接MetaMask钱包
connectWalletBtn.addEventListener("click", async () => {
  try {
    txStatus.innerText = "正在连接钱包...";
    // 向MetaMask请求授权账户（弹框确认）
    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });
    // 显示连接的账户地址（截取前6后4位）
    // const account = accounts[0];
    // const shortAccount = account.slice(0, 6) + "..." + account.slice(-4);
    // 新增：更新全部变量currentAccount
    currentAccount=accounts[0];
    const shortAccount=currentAccount.slice(0,6) + "..." + currentAccount.slice(-4);
    accountDisplay.innerText = `已连接账户: ${shortAccount}`;
    txStatus.innerText = "钱包连接成功";
  } catch (error) {
    txStatus.innerText = `连接钱包失败: ${error.message}`;
    console.log("连接钱包失败:", error);
  }
});

// 5. 发起充值交易（给合约转ETH）
fundBtn.addEventListener("click", async () => {
  // 新增：先检查是否已连接账户
  if (!currentAccount) {
    alert("请先连接MetaMask钱包");
    return;
  }
  // 校验输入的ETH金额
  const ethAmount = parseFloat(ethAmountInput.value);
  if (!ethAmount || ethAmount <= 0) {
    alert("请输入有效的ETH金额（大于0）");
    return;
  }

  try {
    txStatus.innerText = "正在发起充值交易...";
    // 1. 初始化Web3Provider（连接MetaMask）
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    // 2. 获取签名者(已连接的钱包账户)
    const signer = provider.getSigner();
    // 3. 创建合约实例（绑定地址+ABI+签名者）
    const fundContract = new ethers.Contract(
      CONTRACT_ADDRESS,
      CONTRACT_ABI,
      signer
    );

    // 4. 发起充值交易（转换ETH为wei，ethers.js自动处理单位)
    const txResponse = await fundContract.fund({
      value: ethers.utils.parseEther(ethAmount.toString()),
    });

    // 5. 监听交易上链（等待区块确认）
    txStatus.innerText = "交易已发送，等待确认...";
    await txResponse.wait(1); // 等待1个区块确认
    txStatus.innerText =
      "充值成功！交易哈希： " + txResponse.hash.slice(0, 10) + "...";
    ethAmountInput.value = ""; // 清空输入框
  } catch (error) {
    txStatus.innerText = `充值失败: ${error.message}`;
    console.log("充值失败:", error);
  }
});

// 6. 发起提现交易（仅合约所有者可调用）
withdrawBtn.addEventListener("click", async () => {
  // 新增：先检查是否已连接账户
  if (!currentAccount) {
    alert("请先连接MetaMask钱包");
    return;
  }

  try {
    txStatus.innerText = "正在发起提现交易...";
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const signer = provider.getSigner();
    const fundContract = new ethers.Contract(
      CONTRACT_ADDRESS,
      CONTRACT_ABI,
      signer
    );

    const txResponse = await fundContract.withdraw();
    txStatus.innerText = "提现交易已发送，等待确认...";
    await txResponse.wait(1);
    txStatus.innerText =
      "提现成功！交易哈希： " + txResponse.hash.slice(0, 10) + "...";
  } catch (error) {
    txStatus.innerText = `提现失败: ${error.message}`;
    console.log("提现失败:", error);
  }
});

// 新增查询合约余额功能
getBalanceBtn.addEventListener("click", async () => {
  // 新增查询是否已连接账户
  if (!currentAccount) {
    alert("请先连接MetaMask钱包");
    return;
  }
  const provider = new ethers.providers.Web3Provider(window.ethereum);
  const signer = provider.getSigner();
//   const fundContract = new ethers.Contract(
//     CONTRACT_ADDRESS,
//     CONTRACT_ABI,
//     signer
//   );

  const balanceWei = await provider.getBalance(CONTRACT_ADDRESS);   
  const balanceEth = ethers.utils.formatEther(balanceWei);
  contractBalance.innerText = `${balanceEth} ETH`;
});
