# KeyVault

A Next.js web application for secure password and credential management using Zama FHE (Fully Homomorphic Encryption) and blockchain technology.

🌐 **Live Demo**: [https://key-vault.netlify.app/](https://key-vault.netlify.app/)

## Features

- 🔐 **Fully Homomorphic Encryption**: Uses Zama FHE Relayer SDK to encrypt passwords with state-of-the-art homomorphic encryption
- ⛓️ **Blockchain Storage**: Store encrypted credentials securely on Ethereum smart contracts
- 🔑 **Access Control**: Only the owner can decrypt and access their credentials
- 💼 **Wallet Integration**: Seamlessly connect with Ethereum wallets via RainbowKit and Wagmi
- 🛡️ **Privacy First**: Passwords are encrypted before being stored on-chain, ensuring maximum security
- 🗑️ **Easy Management**: Add, view, and delete credentials with a simple, intuitive interface

## Tech Stack

- **Framework**: Next.js 15
- **UI**: React 19
- **Blockchain**: 
  - Wagmi v2
  - Viem
  - Ethers.js v6
  - RainbowKit
- **Encryption**: Zama FHE Relayer SDK
- **Language**: TypeScript

## Requirements

- Node.js 21+
- npm or yarn
- Ethereum wallet (MetaMask, WalletConnect, etc.)
- Sepolia testnet ETH (for transaction fees)

## Installation

1. Clone the repository:
```bash
git clone https://github.com/hoangnam1808/key-vault-interface
cd key-vault-ui
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env.local` file with the necessary environment variables (optional):
```env
# WalletConnect Project ID (optional, for WalletConnect integration)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id
```

4. Run the development server:
```bash
npm run dev
```

5. Open your browser at [http://localhost:3000](http://localhost:3000)


## Usage

### Add a New Credential

1. Connect your Ethereum wallet (make sure you're on Sepolia testnet)
2. Click the "Create New Credential" button or "Create Your First Entry"
3. Fill in the form:
   - **Service Name** (required): e.g., Gmail, GitHub, AWS Console
   - **Username or Email** (optional): Your username or email for the service
   - **Password** (required): The password you want to store securely
4. Click "Save Credential" to start the process:
   - Password is encrypted using Zama FHE (Fully Homomorphic Encryption)
   - Encrypted credential is stored on the blockchain smart contract
   - Transaction is submitted and confirmed on-chain

### View and Decrypt Credentials

1. Your credential list will be displayed after connecting your wallet
2. Click "Reveal Password" to decrypt a credential:
   - The app uses Zama FHE Relayer to decrypt the password
   - You'll need to sign a message to authorize decryption
   - Once decrypted, the password will be displayed
3. After decryption, you can:
   - Copy the password to clipboard
   - Delete the credential if no longer needed

### Delete a Credential

1. Click the "Delete" button on any credential entry
2. Confirm the transaction in your wallet
3. The credential will be marked as deleted and removed from your vault

## Smart Contract

- **Contract Address**: `0x6f31a4A1fCdc4F762ef8D9c24feDaE6FEb201084`
- **Network**: Sepolia Testnet

### Contract Functions

- `addEntry(label, username, encryptedPasswordHandle, encryptedPasswordProof, handle)`: Store a new encrypted credential entry
- `getMyVault()`: Get all credential entries for the connected wallet address
- `getEntry(id)`: Get detailed information of a specific credential entry
- `deleteEntry(id)`: Mark a credential entry as deleted (soft delete)

## Architecture

### Encryption Flow

1. **Encryption**: When adding a credential, the password is encrypted using Zama FHE:
   - Password is converted to a `uint256` value
   - Encrypted using `createEncryptedInput()` with the contract address and user address
   - Generates an encrypted handle and proof
   - Both are stored on-chain

2. **Decryption**: When revealing a password:
   - User generates a keypair using `generateKeypair()`
   - Creates an EIP-712 signature to authorize decryption
   - Calls `userDecrypt()` with the encrypted handle
   - Decrypted value is converted back to the original password string

### Smart Contract Integration

The application interacts with the KeyVault smart contract deployed on Sepolia testnet. All credentials are stored on-chain with encrypted passwords, ensuring that only the owner can decrypt and access them.

## Build and Deploy

### Build for Production

```bash
npm run build
```

### Deploy to Netlify

The project is pre-configured for Netlify in the `netlify.toml` file.

1. Push code to GitHub
2. Connect the repository to Netlify
3. Netlify will automatically build and deploy

## Security Notes

- **Fully Homomorphic Encryption**: Passwords are encrypted using Zama FHE before being stored on-chain
- **On-Chain Storage**: Encrypted credentials are stored on Ethereum blockchain, ensuring immutability and decentralization
- **Access Control**: Only the owner (the wallet address that created the credential) can decrypt and access passwords
- **Private Keys**: Wallet private keys must be kept secure and never shared
- **Decryption Authorization**: Each decryption requires a signed EIP-712 message, adding an extra layer of security
- **No Plaintext Storage**: Passwords are never stored in plaintext, either locally or on-chain

## License

Private repository - All rights reserved

## Development

### Project Structure

```
key-vault-interface/
├── app/                    # Next.js App Router
│   ├── api/               # API routes (if any)
│   ├── layout.tsx        # Root layout
│   ├── page.tsx          # Home page
│   └── providers.tsx     # React providers (Wagmi, QueryClient)
├── src/
│   ├── components/       # React components
│   │   ├── Header.tsx   # Header component with wallet connection
│   │   └── KeyVault.tsx # Main KeyVault component
│   ├── config/          # Configuration files
│   │   ├── contracts.ts # Smart contract ABI & address
│   │   └── wagmi.ts     # Wagmi configuration
│   ├── hooks/           # Custom React hooks
│   │   ├── useEthersSigner.ts # Ethers.js signer hook
│   │   └── useZamaInstance.ts # Zama FHE instance hook
│   └── lib/             # Utility functions
│       └── encryption.ts # Encryption utilities
└── public/              # Static assets
```

### Key Technologies

- **Next.js 15**: React framework with App Router
- **Wagmi v2**: React hooks for Ethereum
- **RainbowKit**: Wallet connection UI
- **Zama FHE Relayer SDK**: Fully Homomorphic Encryption
- **Ethers.js v6**: Ethereum library for signing and transactions
- **Viem**: TypeScript interface for Ethereum

## Contact

- 🌐 **Live Demo**: [ https://key-vault-dev.netlify.app/]( https://key-vault-dev.netlify.app/)
- Repository: [key-vault-ui](https://github.com/hoangnam1808/key-vault-interface)
