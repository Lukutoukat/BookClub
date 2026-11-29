import logo from '@/assets/logo-outline.png'

/*
This component is used to display the footer of the page. It contains links to the GitHub repository and documentation. It is used by the AppSidebar component to display only on desktop.
*/

export const PageFooter = () => {
	return (
		<footer className="flex flex-col items-center mt-auto pt-6">
			<img src={logo} alt="BookClub" className="block w-32 h-auto sm:mb-4 mb-2 object-contain" />
			<div className='flex sm:flex-row flex-col text-center'>
				<span>
					© 2026 Lukutoukat
				</span>
				<span className="ml-3 mr-3 sm:inline hidden">∙</span>
				<div>
					<a
						href="https://github.com/Lukutoukat/BookClub"
						target="_blank"
						rel="noopener noreferrer"
						className="underline  hover:text-link-hover"
					>
						GitHub
					</a><span className="ml-2 mr-2"></span>
					<a
						href="/"
						target="_blank"
						rel="noopener noreferrer"
						className="underline hover:text-link-hover"
					>
						Käyttöohjeet
					</a><span className="ml-2 mr-2"></span>
					<a
						href="https://github.com/Lukutoukat/BookClub/wiki/BookClub-Wiki"
						target="_blank"
						rel="noopener noreferrer"
						className="underline hover:text-link-hover"
					>
						Wiki
					</a>
				</div>
			</div>
		</footer>
	)	
}
