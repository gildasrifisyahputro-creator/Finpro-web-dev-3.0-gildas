"use client";
import { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContract } from "../utils/web3";

const timeline = [
  {
    title: "Created",
    detail: "Paket tercatat dan siap diverifikasi admin.",
    color: "bg-sky-400",
  },
  {
    title: "In transit",
    detail: "Logistik bergerak ke titik distribusi.",
    color: "bg-amber-400",
  },
  {
    title: "Delivered",
    detail: "Bantuan diterima dan status ditutup.",
    color: "bg-emerald-400",
  },
];

type AidPackage = {
  id: string;
  disasterName: string;
  destination: string;
  amount: string;
  status: string;
};

type MetaMaskProvider = {
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
};

const formatAidStatus = (status: bigint) => {
  if (status === 0n) {
    return "Created";
  }

  if (status === 1n) {
    return "In transit";
  }

  if (status === 2n) {
    return "Delivered";
  }

  return `Status ${status.toString()}`;
};

const SEPOLIA_CHAIN_ID = "0xaa36a7";
const SEPOLIA_CHAIN_HEX = "0xaa36a7";
const SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";

export default function Home() {
  const [account, setAccount] = useState<string>("");
  const [ownerAddress, setOwnerAddress] = useState<string>("");
  const [chainId, setChainId] = useState<string>("");
  const [disasterName, setDisasterName] = useState("");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [statusPackageId, setStatusPackageId] = useState("");
  const [newStatus, setNewStatus] = useState("1");
  const [packages, setPackages] = useState<AidPackage[]>([]);
  const [packageCount, setPackageCount] = useState("0");
  const [statusMessage, setStatusMessage] = useState("Waiting for blockchain confirmation");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const shortAccount = account ? `${account.slice(0, 6)}...${account.slice(-4)}` : "Belum terhubung";
  const isSepolia = chainId.toLowerCase() === SEPOLIA_CHAIN_HEX;
  const isAdmin = Boolean(account && ownerAddress && account.toLowerCase() === ownerAddress.toLowerCase());
  const roleLabel = account ? (isAdmin ? "Admin / Owner" : "Donor / Viewer") : "Belum login";

  type ReliefContract = {
    owner: () => Promise<string>;
    packageCount: () => Promise<bigint>;
    getAllPackages: () => Promise<
      Array<{
        id: bigint;
        disasterName: string;
        destination: string;
        amount: bigint;
        description: string;
        status: bigint;
        timestamp: bigint;
      }>
    >;
    createAidPackage: (
      disasterName: string,
      destination: string,
      amount: bigint,
      description: string,
    ) => Promise<{ wait: () => Promise<unknown> }>;
    updateStatus: (id: bigint, newStatus: bigint) => Promise<{ wait: () => Promise<unknown> }>;
  };

  const getInjectedEthereum = (): MetaMaskProvider => {
    const ethereum = typeof window !== "undefined" ? (window as Window & { ethereum?: MetaMaskProvider }).ethereum : undefined;

    if (ethereum) {
      return ethereum;
    }

    throw new Error("Silakan install MetaMask terlebih dahulu!");
  };

  const getWalletErrorMessage = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    const code = typeof error === "object" && error !== null ? (error as { code?: number }).code : undefined;

    if (message.includes("Silakan install MetaMask terlebih dahulu!")) {
      return "MetaMask tidak terdeteksi. Buka halaman ini di browser yang sudah terpasang ekstensi MetaMask.";
    }

    if (code === 4001) {
      return "Permintaan ditolak di MetaMask.";
    }

    if (code === -32002) {
      return "Permintaan MetaMask masih menunggu konfirmasi. Cek popup MetaMask yang mungkin tersembunyi.";
    }

    if (code === 4902) {
      return "Sepolia belum ada di MetaMask. Klik Switch to Sepolia sekali lagi agar jaringan ditambahkan otomatis.";
    }

    return message || "Gagal menghubungkan wallet.";
  };

  const loadDashboardData = useCallback(async (provider: ethers.BrowserProvider) => {
    const disasterContract = (await getContract(provider)) as unknown as ReliefContract;
    const owner = await disasterContract.owner();
    const totalPackages = await disasterContract.packageCount();
    const records = await disasterContract.getAllPackages();

    setOwnerAddress(owner);
    setPackageCount(totalPackages.toString());
    setPackages(
      records.map((item) => ({
        id: `AID-${item.id.toString().padStart(3, "0")}`,
        disasterName: item.disasterName,
        destination: item.destination,
        amount: `${ethers.formatEther(item.amount)} ETH`,
        status: formatAidStatus(item.status),
      })),
    );
  }, []);

  const connectWallet = async () => {
    try {
      const provider = new ethers.BrowserProvider(getInjectedEthereum());
      await provider.send("eth_requestAccounts", []);
      const network = await provider.getNetwork();
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      setAccount(address);
      setChainId(`0x${network.chainId.toString(16)}`);
      setStatusMessage(`Wallet terhubung: ${address}`);
      await loadDashboardData(provider);
    } catch (error) {
      console.error(error);
      setStatusMessage(getWalletErrorMessage(error));
    }
  };

  const switchToSepolia = async () => {
    try {
      const ethereum = getInjectedEthereum();
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: SEPOLIA_CHAIN_ID }],
      });
      setStatusMessage("MetaMask sudah dipindahkan ke Sepolia.");
    } catch (error) {
      console.error(error);

      if ((error as { code?: number }).code === 4902) {
        try {
          const ethereum = getInjectedEthereum();
          await ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: SEPOLIA_CHAIN_ID,
                chainName: "Sepolia",
                nativeCurrency: {
                  name: "Sepolia ETH",
                  symbol: "ETH",
                  decimals: 18,
                },
                rpcUrls: [SEPOLIA_RPC_URL],
                blockExplorerUrls: ["https://sepolia.etherscan.io"],
              },
            ],
          });
          setStatusMessage("Sepolia berhasil ditambahkan ke MetaMask. Klik Connect MetaMask lagi.");
          return;
        } catch (addError) {
          console.error(addError);
          setStatusMessage(getWalletErrorMessage(addError));
          return;
        }
      }

      setStatusMessage(getWalletErrorMessage(error));
    }
  };

  useEffect(() => {
    let disasterContract: Awaited<ReturnType<typeof getContract>> | undefined;
    let ethereumProvider: MetaMaskProvider | undefined;
    let mounted = true;

    const syncWalletAndNetwork = async () => {
      if (!mounted) {
        return;
      }

      const provider = new ethers.BrowserProvider(getInjectedEthereum());
      const network = await provider.getNetwork();
      setChainId(`0x${network.chainId.toString(16)}`);

      try {
        const signer = await provider.getSigner();
        const address = await signer.getAddress();
        setAccount(address);
      } catch {
        setAccount("");
      }

      await loadDashboardData(provider);

      disasterContract = await getContract(provider);
    };

    const refreshFromChain = async () => {
      if (!mounted) {
        return;
      }

      const provider = new ethers.BrowserProvider(getInjectedEthereum());
      await loadDashboardData(provider);
    };

    const handleAccountsChanged = () => {
      void syncWalletAndNetwork();
    };

    const handleChainChanged = (...args: unknown[]) => {
      const [nextChainId] = args;

      if (typeof nextChainId === "string") {
        setChainId(nextChainId);
      }

      void syncWalletAndNetwork();
    };

    const bootstrap = async () => {
      try {
        ethereumProvider = getInjectedEthereum();
        await syncWalletAndNetwork();

        disasterContract?.removeAllListeners("AidCreated");
        disasterContract?.removeAllListeners("StatusUpdated");

        disasterContract = await getContract(new ethers.BrowserProvider(ethereumProvider));
        disasterContract.on("AidCreated", refreshFromChain);
        disasterContract.on("StatusUpdated", refreshFromChain);

        ethereumProvider.removeListener?.("accountsChanged", handleAccountsChanged);
        ethereumProvider.removeListener?.("chainChanged", handleChainChanged);
        ethereumProvider.on("accountsChanged", handleAccountsChanged);
        ethereumProvider.on("chainChanged", handleChainChanged);
      } catch (error) {
        console.error(error);
      }
    };

    void bootstrap();

    return () => {
      mounted = false;
      disasterContract?.removeAllListeners("AidCreated");
      disasterContract?.removeAllListeners("StatusUpdated");
      ethereumProvider?.removeListener?.("accountsChanged", handleAccountsChanged);
      ethereumProvider?.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [loadDashboardData]);

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (!isSepolia) {
        setStatusMessage("Pindahkan MetaMask ke Sepolia sebelum mengirim transaksi.");
        return;
      }

      setIsSubmitting(true);
      setStatusMessage("Menghubungkan ke kontrak...");

      const provider = new ethers.BrowserProvider(getInjectedEthereum());
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      setAccount(address);

      const disasterContract = (await getContract(signer)) as unknown as ReliefContract;
      const transaction = await disasterContract.createAidPackage(
        disasterName,
        destination,
        ethers.parseEther(amount),
        description,
      );

      setStatusMessage("Transaksi terkirim. Menunggu konfirmasi...");
      await transaction.wait();
      await loadDashboardData(provider);

      setStatusMessage("Paket bantuan berhasil dicatat di blockchain.");
      setDisasterName("");
      setDestination("");
      setAmount("");
      setDescription("");
    } catch (error) {
      console.error(error);
      setStatusMessage("Gagal mengirim transaksi ke kontrak.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (!isSepolia) {
        setStatusMessage("Pindahkan MetaMask ke Sepolia sebelum memperbarui status.");
        return;
      }

      setIsSubmitting(true);
      setStatusMessage("Memproses pembaruan status...");

      const provider = new ethers.BrowserProvider(getInjectedEthereum());
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      setAccount(address);

      const disasterContract = (await getContract(signer)) as unknown as ReliefContract;
      const transaction = await disasterContract.updateStatus(
        BigInt(statusPackageId),
        BigInt(newStatus),
      );

      setStatusMessage("Status dikirim ke blockchain. Menunggu konfirmasi...");
      await transaction.wait();
      await loadDashboardData(provider);

      setStatusMessage("Status bantuan berhasil diperbarui.");
      setStatusPackageId("");
      setNewStatus("1");
    } catch (error) {
      console.error(error);
      setStatusMessage("Gagal memperbarui status paket.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_#10233f_0%,_#07111f_40%,_#02050b_100%)] text-slate-100">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute left-[-10rem] top-[-8rem] h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="absolute right-[-6rem] top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute bottom-[-8rem] left-1/3 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-8 rounded-3xl border border-white/10 bg-white/5 px-5 py-4 shadow-2xl shadow-black/20 backdrop-blur-xl sm:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-cyan-200">
                Blockchain relief command center
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                DisasterReliefChain
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
                A transparent disaster-response dashboard for tracking aid packages,
                documenting delivery status, and keeping every transfer visible to the public.
              </p>
            </div>

            <button
              onClick={connectWallet}
              className="inline-flex items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:bg-cyan-300"
            >
              {account ? shortAccount : "Connect MetaMask"}
            </button>

            {!isSepolia ? (
              <button
                onClick={switchToSepolia}
                className="inline-flex items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:-translate-y-0.5 hover:bg-amber-400/20"
              >
                Switch to Sepolia
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-col gap-2 text-sm text-slate-300 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="rounded-full border border-white/10 bg-slate-950/40 px-3 py-1.5">
              Akun: {shortAccount}
            </div>
            <div className="rounded-full border border-white/10 bg-slate-950/40 px-3 py-1.5">
              Sinkronisasi: {packages.length > 0 ? `${packages.length} paket dimuat` : "menunggu data blockchain"}
            </div>
            <div className="rounded-full border border-white/10 bg-slate-950/40 px-3 py-1.5">
              Status: {isSubmitting ? "memproses transaksi" : statusMessage}
            </div>
            <div className={`rounded-full border px-3 py-1.5 ${isSepolia ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-amber-400/30 bg-amber-400/10 text-amber-200"}`}>
              Jaringan: {chainId ? (isSepolia ? "Sepolia" : chainId) : "belum terbaca"}
            </div>
            <div className={`rounded-full border px-3 py-1.5 ${isAdmin ? "border-sky-400/30 bg-sky-400/10 text-sky-200" : "border-white/10 bg-slate-950/40 text-slate-300"}`}>
              Peran: {roleLabel}
            </div>
            {!isSepolia ? (
              <div className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-amber-200">
                Mode aman: write action diblokir sampai jaringan Sepolia aktif
              </div>
            ) : null}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Paket aktif", value: packageCount, tone: "text-sky-300" },
              { label: "Wilayah terdampak", value: "7", tone: "text-emerald-300" },
              { label: "Status transparan", value: "100%", tone: "text-amber-300" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3">
                <div className={`text-2xl font-semibold ${item.tone}`}>{item.value}</div>
                <div className="mt-1 text-sm text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.05fr_1.4fr]">
          <section className="rounded-[2rem] border border-white/10 bg-white/6 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                  Admin console
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-white">Create aid package</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Record the relief package details before pushing them on-chain.
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-right text-xs text-emerald-200">
                Sepolia ready
                <div className="mt-1 font-medium text-emerald-100">Public audit trail</div>
              </div>
            </div>

            <form onSubmit={handleCreatePackage} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-200">Nama bencana</label>
                <input
                  type="text"
                  value={disasterName}
                  onChange={(e) => setDisasterName(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                  placeholder="Contoh: Gempa Cianjur"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-200">Lokasi tujuan</label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                  placeholder="Contoh: Posko Utama Desa X"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-200">Jumlah bantuan (ETH)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                    placeholder="Contoh: 1.5"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-200">Live status</label>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-300">
                    {isSubmitting ? "Processing transaction..." : statusMessage}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-200">Deskripsi</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-32 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                  placeholder="Kebutuhan logistik mendesak..."
                  rows={4}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !isSepolia}
                className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-sky-500 px-4 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? "Mengirim..." : isSepolia ? "Simpan ke Blockchain" : "Pindah ke Sepolia dulu"}
              </button>
            </form>
          </section>

          <section className="space-y-6">
            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                    Admin actions
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Update package status</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    Gunakan ini untuk mengubah status paket dari Created ke In transit atau Delivered.
                  </p>
                </div>
              </div>

              <form onSubmit={handleUpdateStatus} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-200">Package ID</label>
                  <input
                    type="number"
                    min="1"
                    value={statusPackageId}
                    onChange={(e) => setStatusPackageId(e.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                    placeholder="Contoh: 1"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-200">Status baru</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                  >
                    <option value="0">Created</option>
                    <option value="1">In transit</option>
                    <option value="2">Delivered</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !isSepolia}
                  className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 px-4 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? "Mengirim..." : isSepolia ? "Update Status" : "Pindah ke Sepolia dulu"}
                </button>
              </form>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                    Public dashboard
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Transparency timeline</h2>
                </div>
                <div className="text-sm text-slate-400">Every package leaves a traceable record.</div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {timeline.map((step) => (
                  <div key={step.title} className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                    <div className="flex items-center gap-3">
                      <span className={`h-3 w-3 rounded-full ${step.color}`} />
                      <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-200">
                        {step.title}
                      </h3>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-400">{step.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">
                    Latest records
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Aid package feed</h2>
                </div>
                <div className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1 text-xs text-slate-400">
                  Live sample data
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {packages.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/30 p-4 text-sm leading-6 text-slate-400">
                    Belum ada data on-chain yang dimuat. Hubungkan MetaMask untuk mengambil data dari kontrak.
                  </div>
                ) : (
                  packages.map((item) => (
                    <article key={item.id} className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{item.id}</div>
                          <h3 className="mt-2 text-lg font-semibold text-white">{item.disasterName}</h3>
                          <p className="mt-1 text-sm text-slate-400">{item.destination}</p>
                        </div>
                        <div className="flex flex-col items-start gap-2 sm:items-end">
                          <div className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-sm font-medium text-cyan-200">
                            {item.status}
                          </div>
                          <div className="text-lg font-semibold text-emerald-300">{item.amount}</div>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>

              <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-slate-950/30 p-4 text-sm leading-6 text-slate-400">
                Hubungkan MetaMask, kirim bantuan, lalu pantau setiap langkah distribusi dari dashboard ini.
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}