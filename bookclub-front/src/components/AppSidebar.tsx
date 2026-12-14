import {
	Sidebar,
	SidebarContent,
	SidebarGroup,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarSeparator,
	SidebarTrigger
} from '@/components/ui/sidebar'
import {Link, useLocation} from 'react-router-dom'
import {type MenuItem} from './PageMenu'
import {type ReactNode} from 'react'
import logo from '@/assets/logo-outline.png'

interface AppSidebarProps {
	menuItems: MenuItem[]
	children?: ReactNode
}

export function AppSidebar({ menuItems, children }: AppSidebarProps) {
	const location = useLocation()

    return (
		<SidebarProvider>
			<Sidebar variant="inset" collapsible="icon">
				<SidebarContent>
					<SidebarGroup>
						<nav aria-label='Primary navigation'>
							<SidebarMenu>
								<SidebarMenuItem>
									<div className="inline-flex w-full">
										<div className="
											inline-flex justify-start items-center
											starting:opacity-0
											group-data-[collapsible=icon]:hidden"
										>
											<img src={logo} alt="BookClub" className="block w-10 ml-3 object-contain"/>
											<span className="font-heading pl-2.5 select-none">BookClub</span>
										</div>

										<SidebarTrigger className="p-4 ml-auto dark:hover:bg-sidebar-accent"/>
									</div>
								</SidebarMenuItem>
							</SidebarMenu>

							<SidebarSeparator className='my-2 ml-auto bg-border' />

							<SidebarMenu>
								{menuItems.map((item) => {
									const isActive = location.pathname === item.to
									return (
										<SidebarMenuItem key={item.to} className='w-full'>
											<SidebarMenuButton asChild isActive={isActive} className="focus-visible:ring-inset">
												<Link to={item.to} className="flex items-center gap-2 mr-auto">
													{item.icon}
													<span>{item.label}</span>
												</Link>
											</SidebarMenuButton>
										</SidebarMenuItem>
									)
								})}
							</SidebarMenu>
						</nav>
					</SidebarGroup>
				</SidebarContent>
			</Sidebar>
			<SidebarInset>
        		{children}
			</SidebarInset>
		</SidebarProvider>
	)
}
	