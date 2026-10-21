import { VaultProvider, useVault } from '@/context/VaultContext'
import { DirectoryGate } from '@/components/onboarding/DirectoryGate'
import { Workspace } from '@/components/layout/Workspace'

function JournalApp() {
  const { status } = useVault()

  if (status !== 'ready') {
    return <DirectoryGate />
  }

  return <Workspace />
}

function App() {
  return (
    <VaultProvider>
      <JournalApp />
    </VaultProvider>
  )
}

export default App
