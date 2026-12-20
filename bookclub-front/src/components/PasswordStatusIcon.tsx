import { Check, X } from 'lucide-react'

const PasswordStatusIcon = ({ valid }: { valid: boolean }) => valid
	? <Check aria-hidden="true" className="size-5 shrink-0 text-foreground" />
	: <X aria-hidden="true" className="size-5 shrink-0 text-dangerous" />

export default PasswordStatusIcon
