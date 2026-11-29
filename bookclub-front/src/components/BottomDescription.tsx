import logo from '@/assets/logo-outline.png'
import { PageFooter } from './PageFooter'

export const BottomDescription = () => {
	return (
		<>
		<div className="flex flex-col gap-6 w-full items-center justify-center">
			<img src={logo} alt="BookClub" className="block w-32 h-auto object-contain" />
			<PageFooter />
		</div>
		</>
	)
}
