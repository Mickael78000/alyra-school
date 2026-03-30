# Alyra Ethereum Bootcamp - Voting dApp

A production-ready decentralized voting application built with React, RainbowKit, Wagmi, and Viem for Ethereum Sepolia testnet. This project demonstrates a complete full-stack blockchain application with role-based access control, real-time contract interactions, and modern UX patterns.

## Project Architecture

### Smart Contract Features (Voting.sol)
- **Admin Functions**: Register voters (whitelist), manage workflow sessions (proposal registration, voting, tallying)
- **Voter Functions**: Create proposals during proposal sessions, cast votes during voting sessions
- **Workflow States**: RegisteringVoters → ProposalsRegistrationStarted → ProposalsRegistrationEnded → VotingSessionStarted → VotingSessionEnded → VotesTallied
- **Events**: VoterRegistered, ProposalRegistered, Voted, WorkflowStatusChange, VoteTallied

### Frontend Stack
- **Framework**: React 18 + TypeScript + Vite
- **Wallet Integration**: RainbowKit (MetaMask support)
- **Ethereum Interaction**: Wagmi v2 + Viem
- **Styling**: Tailwind CSS (Ethereum Foundation color palette)
- **State Management**: TanStack React Query
- **Network**: Sepolia Testnet (chainId: 11155111)

### Key Features
- Auto-detect wallet connection and user role (admin/voter)
- Role-based UI (admin view vs voter view with toggle for owner)
- Real-time contract state updates
- Transaction status notifications with loading states
- Mobile-first responsive design
- Error handling and validation

---

## Backend Setup (Hardhat)

### Prerequisites
- Node.js 18+
- Hardhat 3 Beta
- Sepolia testnet ETH (from faucet)

### Installation

```bash
npm install
```

### Running Tests

```bash
npx hardhat test
npx hardhat test solidity
npx hardhat test mocha
```

### Deploy to Sepolia

1. Set your private key:
```bash
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
```

2. Deploy the Voting contract:
```bash
npx hardhat ignition deploy --network sepolia ignition/modules/Voting.ts
```

3. Save the deployed contract address for frontend configuration.

---

## Frontend Setup (React + RainbowKit)

### 1. Create Vite Project

```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
```

### 2. Install Dependencies

```bash
npm install @rainbow-me/rainbowkit wagmi viem@2.x @tanstack/react-query
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

### 3. Configure Tailwind CSS

Create/update `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        eth: {
          blue: '#627EEA',
          purple: '#9C27B0',
          dark: '#1A1B1F',
          light: '#F7F8FA',
        },
      },
    },
  },
  plugins: [],
}
```

### 4. Update Vite Config

Create/update `vite.config.ts`:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env': {}
  },
  resolve: {
    alias: {
      process: "process/browser",
      stream: "stream-browserify",
      zlib: "browserify-zlib",
      util: 'util'
    }
  }
})
```

### 5. Add Tailwind Directives

Update `src/index.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
    sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

### 6. Complete Frontend Code

Create `src/App.tsx`:

```typescript
import '@rainbow-me/rainbowkit/styles.css';
import { getDefaultConfig, RainbowKitProvider, ConnectButton } from '@rainbow-me/rainbowkit';
import { WagmiProvider, useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { sepolia } from 'wagmi/chains';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { formatAddress } from './utils';

const CONTRACT_ADDRESS = '0x123...abc' as `0x${string}`;

const VOTING_ABI = [
  {
    inputs: [{ internalType: 'address', name: '_voterAddress', type: 'address' }],
    name: 'registerVoter',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'string', name: '_description', type: 'string' }],
    name: 'createProposal',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: '_proposalId', type: 'uint256' }],
    name: 'vote',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'startProposalsRegistration',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'endProposalsRegistration',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'startVotingSession',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'endVotingSession',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'tallyVotes',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'owner',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'voters',
    outputs: [
      { internalType: 'bool', name: 'isRegistered', type: 'bool' },
      { internalType: 'bool', name: 'hasVoted', type: 'bool' },
      { internalType: 'uint256', name: 'votedProposalId', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    name: 'proposals',
    outputs: [
      { internalType: 'string', name: 'description', type: 'string' },
      { internalType: 'uint256', name: 'voteCount', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'workflowStatus',
    outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'winningProposalId',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'proposalsCount',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: 'address', name: 'voterAddress', type: 'address' }],
    name: 'VoterRegistered',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, internalType: 'uint256', name: 'proposalId', type: 'uint256' }],
    name: 'ProposalRegistered',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, internalType: 'address', name: 'voter', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'proposalId', type: 'uint256' },
    ],
    name: 'Voted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, internalType: 'uint8', name: 'previousStatus', type: 'uint8' },
      { indexed: false, internalType: 'uint8', name: 'newStatus', type: 'uint8' },
    ],
    name: 'WorkflowStatusChange',
    type: 'event',
  },
] as const;

const config = getDefaultConfig({
  appName: 'Alyra Voting dApp',
  projectId: 'YOUR_WALLETCONNECT_PROJECT_ID',
  chains: [sepolia],
  ssr: false,
});

const queryClient = new QueryClient();

const WORKFLOW_STATUS = {
  0: 'Registering Voters',
  1: 'Proposals Registration Started',
  2: 'Proposals Registration Ended',
  3: 'Voting Session Started',
  4: 'Voting Session Ended',
  5: 'Votes Tallied',
};

function Header({ isAdmin, toggleView }: { isAdmin: boolean; toggleView: () => void }) {
  return (
    <header className="bg-eth-dark text-white py-6 px-4 shadow-lg">
      <div className="container mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        <h1 className="text-2xl md:text-3xl font-bold">Alyra Voting dApp</h1>
        <div className="flex items-center gap-4">
          <button
            onClick={toggleView}
            className="px-4 py-2 bg-eth-purple hover:bg-purple-700 rounded-lg transition-colors text-sm font-medium"
          >
            {isAdmin ? 'Switch to Voter View' : 'Switch to Admin View'}
          </button>
          <ConnectButton />
        </div>
      </div>
    </header>
  );
}

function Toast({ message, type }: { message: string; type: 'success' | 'error' | 'info' }) {
  const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-eth-blue';
  return (
    <div className={`fixed top-20 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-in`}>
      {message}
    </div>
  );
}

function AdminView() {
  const [voterAddress, setVoterAddress] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const { data: workflowStatus } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'workflowStatus',
  });

  const { data: proposalsCount } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'proposalsCount',
  });

  const { writeContract: registerVoter, data: registerHash, isPending: isRegisterPending } = useWriteContract();
  const { writeContract: startProposals, data: startProposalsHash, isPending: isStartProposalsPending } = useWriteContract();
  const { writeContract: endProposals, data: endProposalsHash, isPending: isEndProposalsPending } = useWriteContract();
  const { writeContract: startVoting, data: startVotingHash, isPending: isStartVotingPending } = useWriteContract();
  const { writeContract: endVoting, data: endVotingHash, isPending: isEndVotingPending } = useWriteContract();
  const { writeContract: tally, data: tallyHash, isPending: isTallyPending } = useWriteContract();

  const { isSuccess: isRegisterSuccess } = useWaitForTransactionReceipt({ hash: registerHash });
  const { isSuccess: isStartProposalsSuccess } = useWaitForTransactionReceipt({ hash: startProposalsHash });
  const { isSuccess: isEndProposalsSuccess } = useWaitForTransactionReceipt({ hash: endProposalsHash });
  const { isSuccess: isStartVotingSuccess } = useWaitForTransactionReceipt({ hash: startVotingHash });
  const { isSuccess: isEndVotingSuccess } = useWaitForTransactionReceipt({ hash: endVotingHash });
  const { isSuccess: isTallySuccess } = useWaitForTransactionReceipt({ hash: tallyHash });

  useEffect(() => {
    if (isRegisterSuccess) showToast('Voter registered successfully', 'success');
  }, [isRegisterSuccess]);

  useEffect(() => {
    if (isStartProposalsSuccess) showToast('Proposals registration started', 'success');
  }, [isStartProposalsSuccess]);

  useEffect(() => {
    if (isEndProposalsSuccess) showToast('Proposals registration ended', 'success');
  }, [isEndProposalsSuccess]);

  useEffect(() => {
    if (isStartVotingSuccess) showToast('Voting session started', 'success');
  }, [isStartVotingSuccess]);

  useEffect(() => {
    if (isEndVotingSuccess) showToast('Voting session ended', 'success');
  }, [isEndVotingSuccess]);

  useEffect(() => {
    if (isTallySuccess) showToast('Votes tallied successfully', 'success');
  }, [isTallySuccess]);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleRegisterVoter = () => {
    if (!voterAddress || !/^0x[a-fA-F0-9]{40}$/.test(voterAddress)) {
      showToast('Invalid Ethereum address', 'error');
      return;
    }
    registerVoter({
      address: CONTRACT_ADDRESS,
      abi: VOTING_ABI,
      functionName: 'registerVoter',
      args: [voterAddress as `0x${string}`],
    });
    setVoterAddress('');
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {toast && <Toast message={toast.message} type={toast.type} />}
      
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-2xl font-bold text-eth-dark mb-4">Admin Dashboard</h2>
        <div className="bg-eth-light p-4 rounded-lg mb-6">
          <p className="text-lg font-semibold text-eth-dark">
            Current Status: <span className="text-eth-blue">{WORKFLOW_STATUS[Number(workflowStatus) as keyof typeof WORKFLOW_STATUS]}</span>
          </p>
          <p className="text-sm text-gray-600 mt-2">Total Proposals: {Number(proposalsCount) || 0}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-xl font-bold text-eth-dark mb-4">Register Voter</h3>
          <div className="space-y-4">
            <input
              type="text"
              placeholder="0x..."
              value={voterAddress}
              onChange={(e) => setVoterAddress(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-eth-blue focus:border-transparent"
            />
            <button
              onClick={handleRegisterVoter}
              disabled={isRegisterPending || Number(workflowStatus) !== 0}
              className="w-full bg-eth-blue hover:bg-blue-600 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isRegisterPending ? 'Registering...' : 'Register Voter'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-xl font-bold text-eth-dark mb-4">Workflow Management</h3>
          <div className="space-y-3">
            <button
              onClick={() => startProposals({ address: CONTRACT_ADDRESS, abi: VOTING_ABI, functionName: 'startProposalsRegistration' })}
              disabled={isStartProposalsPending || Number(workflowStatus) !== 0}
              className="w-full bg-eth-purple hover:bg-purple-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isStartProposalsPending ? 'Starting...' : 'Start Proposals Registration'}
            </button>
            <button
              onClick={() => endProposals({ address: CONTRACT_ADDRESS, abi: VOTING_ABI, functionName: 'endProposalsRegistration' })}
              disabled={isEndProposalsPending || Number(workflowStatus) !== 1}
              className="w-full bg-eth-purple hover:bg-purple-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isEndProposalsPending ? 'Ending...' : 'End Proposals Registration'}
            </button>
            <button
              onClick={() => startVoting({ address: CONTRACT_ADDRESS, abi: VOTING_ABI, functionName: 'startVotingSession' })}
              disabled={isStartVotingPending || Number(workflowStatus) !== 2}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isStartVotingPending ? 'Starting...' : 'Start Voting Session'}
            </button>
            <button
              onClick={() => endVoting({ address: CONTRACT_ADDRESS, abi: VOTING_ABI, functionName: 'endVotingSession' })}
              disabled={isEndVotingPending || Number(workflowStatus) !== 3}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isEndVotingPending ? 'Ending...' : 'End Voting Session'}
            </button>
            <button
              onClick={() => tally({ address: CONTRACT_ADDRESS, abi: VOTING_ABI, functionName: 'tallyVotes' })}
              disabled={isTallyPending || Number(workflowStatus) !== 4}
              className="w-full bg-orange-600 hover:bg-orange-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isTallyPending ? 'Tallying...' : 'Tally Votes'}
            </button>
          </div>
        </div>
      </div>

      <ProposalsList />
    </div>
  );
}

function VoterView() {
  const { address } = useAccount();
  const [proposalDescription, setProposalDescription] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const { data: voterData } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'voters',
    args: address ? [address] : undefined,
  });

  const { data: workflowStatus } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'workflowStatus',
  });

  const { writeContract: createProposal, data: createHash, isPending: isCreatePending } = useWriteContract();
  const { isSuccess: isCreateSuccess } = useWaitForTransactionReceipt({ hash: createHash });

  useEffect(() => {
    if (isCreateSuccess) {
      showToast('Proposal created successfully', 'success');
      setProposalDescription('');
    }
  }, [isCreateSuccess]);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleCreateProposal = () => {
    if (!proposalDescription.trim()) {
      showToast('Proposal description cannot be empty', 'error');
      return;
    }
    createProposal({
      address: CONTRACT_ADDRESS,
      abi: VOTING_ABI,
      functionName: 'createProposal',
      args: [proposalDescription],
    });
  };

  const isRegistered = voterData?.[0];
  const hasVoted = voterData?.[1];

  if (!address) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <h2 className="text-2xl font-bold text-eth-dark mb-4">Connect Your Wallet</h2>
          <p className="text-gray-600">Please connect your wallet to participate in voting</p>
        </div>
      </div>
    );
  }

  if (!isRegistered) {
    return (
      <div className="container mx-auto px-4 py-8">
        {toast && <Toast message={toast.message} type={toast.type} />}
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <h2 className="text-2xl font-bold text-eth-dark mb-4">Not Registered</h2>
          <p className="text-gray-600">You are not registered as a voter. Please contact the admin.</p>
          <p className="text-sm text-gray-500 mt-2">Your address: {formatAddress(address)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {toast && <Toast message={toast.message} type={toast.type} />}
      
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-2xl font-bold text-eth-dark mb-4">Voter Dashboard</h2>
        <div className="bg-eth-light p-4 rounded-lg">
          <p className="text-lg font-semibold text-eth-dark">
            Current Status: <span className="text-eth-blue">{WORKFLOW_STATUS[Number(workflowStatus) as keyof typeof WORKFLOW_STATUS]}</span>
          </p>
          <p className="text-sm text-gray-600 mt-2">
            Voting Status: {hasVoted ? '✅ You have voted' : '⏳ Not voted yet'}
          </p>
        </div>
      </div>

      {Number(workflowStatus) === 1 && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h3 className="text-xl font-bold text-eth-dark mb-4">Create Proposal</h3>
          <div className="space-y-4">
            <textarea
              placeholder="Enter your proposal description..."
              value={proposalDescription}
              onChange={(e) => setProposalDescription(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-eth-blue focus:border-transparent"
            />
            <button
              onClick={handleCreateProposal}
              disabled={isCreatePending}
              className="w-full bg-eth-blue hover:bg-blue-600 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {isCreatePending ? 'Creating...' : 'Create Proposal'}
            </button>
          </div>
        </div>
      )}

      <ProposalsList canVote={Number(workflowStatus) === 3 && !hasVoted} />
    </div>
  );
}

function ProposalsList({ canVote = false }: { canVote?: boolean }) {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const { data: proposalsCount } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'proposalsCount',
  });

  const { data: winningProposalId } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'winningProposalId',
  });

  const { data: workflowStatus } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'workflowStatus',
  });

  const { writeContract: vote, data: voteHash, isPending: isVotePending } = useWriteContract();
  const { isSuccess: isVoteSuccess } = useWaitForTransactionReceipt({ hash: voteHash });

  useEffect(() => {
    if (isVoteSuccess) showToast('Vote cast successfully', 'success');
  }, [isVoteSuccess]);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const handleVote = (proposalId: number) => {
    vote({
      address: CONTRACT_ADDRESS,
      abi: VOTING_ABI,
      functionName: 'vote',
      args: [BigInt(proposalId)],
    });
  };

  const count = Number(proposalsCount) || 0;

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      {toast && <Toast message={toast.message} type={toast.type} />}
      <h3 className="text-xl font-bold text-eth-dark mb-4">Proposals</h3>
      {count === 0 ? (
        <p className="text-gray-600 text-center py-8">No proposals yet</p>
      ) : (
        <div className="space-y-4">
          {Array.from({ length: count }, (_, i) => (
            <ProposalCard
              key={i}
              proposalId={i}
              canVote={canVote}
              onVote={handleVote}
              isVoting={isVotePending}
              isWinner={Number(workflowStatus) === 5 && Number(winningProposalId) === i}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProposalCard({
  proposalId,
  canVote,
  onVote,
  isVoting,
  isWinner,
}: {
  proposalId: number;
  canVote: boolean;
  onVote: (id: number) => void;
  isVoting: boolean;
  isWinner: boolean;
}) {
  const { data: proposal } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'proposals',
    args: [BigInt(proposalId)],
  });

  if (!proposal) return null;

  const [description, voteCount] = proposal;

  return (
    <div className={`border rounded-lg p-4 ${isWinner ? 'border-green-500 bg-green-50' : 'border-gray-200'}`}>
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <h4 className="font-semibold text-eth-dark">Proposal #{proposalId}</h4>
          <p className="text-gray-700 mt-2">{description}</p>
        </div>
        {isWinner && <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">Winner</span>}
      </div>
      <div className="flex justify-between items-center mt-4">
        <span className="text-sm text-gray-600">Votes: {Number(voteCount)}</span>
        {canVote && (
          <button
            onClick={() => onVote(proposalId)}
            disabled={isVoting}
            className="bg-eth-blue hover:bg-blue-600 disabled:bg-gray-400 text-white font-semibold py-1 px-4 rounded-lg transition-colors text-sm"
          >
            {isVoting ? 'Voting...' : 'Vote'}
          </button>
        )}
      </div>
    </div>
  );
}

function MainApp() {
  const { address } = useAccount();
  const [showAdminView, setShowAdminView] = useState(false);

  const { data: owner } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: VOTING_ABI,
    functionName: 'owner',
  });

  const isOwner = address && owner && address.toLowerCase() === owner.toLowerCase();

  useEffect(() => {
    if (isOwner) setShowAdminView(true);
  }, [isOwner]);

  return (
    <div className="min-h-screen bg-eth-light">
      <Header isAdmin={showAdminView} toggleView={() => setShowAdminView(!showAdminView)} />
      {showAdminView ? <AdminView /> : <VoterView />}
    </div>
  );
}

function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <MainApp />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
```

Create `src/utils.ts`:

```typescript
export function formatAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
```

### 7. Update Main Entry Point

Update `src/main.tsx`:

```typescript
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

### 8. Environment Configuration

Create `.env` in frontend directory:

```env
VITE_WALLETCONNECT_PROJECT_ID=your_project_id_here
VITE_CONTRACT_ADDRESS=0x123...abc
```

Update the `CONTRACT_ADDRESS` in `App.tsx` to use:
```typescript
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
```

### 9. Run Development Server

```bash
npm run dev
```

Visit `http://localhost:5173` and connect your MetaMask wallet (ensure you're on Sepolia testnet).

---

## Configuration Checklist

- [ ] Deploy Voting.sol to Sepolia and save contract address
- [ ] Update `CONTRACT_ADDRESS` in `App.tsx` with deployed address
- [ ] Get WalletConnect Project ID from https://cloud.walletconnect.com
- [ ] Update `projectId` in RainbowKit config
- [ ] Ensure MetaMask is connected to Sepolia testnet
- [ ] Fund admin wallet with Sepolia ETH
- [ ] Test voter registration flow
- [ ] Test proposal creation and voting

---

## Smart Contract ABI Notes

The provided ABI includes all essential functions. If your deployed contract has additional functions (e.g., `getProposal`, `getVoter`), extend the ABI accordingly. Ensure event signatures match your Solidity contract for proper event listening.

---

## Troubleshooting

### Common Issues

1. **RainbowKit Connection Fails**
   - Ensure WalletConnect Project ID is valid
   - Check MetaMask is unlocked and on Sepolia

2. **Transaction Reverts**
   - Verify workflow status before calling functions
   - Ensure caller has appropriate role (admin/voter)
   - Check voter is registered before creating proposals/voting

3. **Contract Reads Return Undefined**
   - Confirm contract address is correct
   - Verify ABI matches deployed contract
   - Check Sepolia RPC is responsive

4. **Styling Issues**
   - Run `npx tailwindcss -i ./src/index.css -o ./dist/output.css --watch`
   - Clear browser cache

---

## Production Deployment

### Frontend (Vercel/Netlify)

```bash
npm run build
```

Deploy `dist` folder to hosting provider. Set environment variables:
- `VITE_CONTRACT_ADDRESS`
- `VITE_WALLETCONNECT_PROJECT_ID`

### Backend (Sepolia)

Contract is immutable once deployed. For upgrades, deploy new version and update frontend config.

---

## Security Considerations

- Never commit private keys or mnemonics
- Use hardware wallets for mainnet deployments
- Audit smart contracts before production
- Implement rate limiting for frontend API calls
- Validate all user inputs on frontend and contract

---

## License

MIT

---

## Resources

- [Hardhat Documentation](https://hardhat.org/docs)
- [RainbowKit Docs](https://www.rainbowkit.com/docs/introduction)
- [Wagmi Documentation](https://wagmi.sh)
- [Viem Documentation](https://viem.sh)
- [Sepolia Faucet](https://sepoliafaucet.com)
- [Ethereum Foundation](https://ethereum.org)
