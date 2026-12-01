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
import {PageFooter} from './PageFooter'
import logo from '@/assets/logo.png'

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
						<SidebarMenu>
							<SidebarMenuItem>
								<div className="inline-flex w-full">
									<div className="
										inline-flex justify-center items-center
										transition-opacity duration-300 ease-linear
										starting:opacity-0
										group-data-[collapsible=icon]:hidden"
									>
										<img src={logo} alt="BookClub" className="block w-10 ml-3 object-contain"/>
										<span className="font-heading pl-2.5 select-none">BookClub</span>
									</div>

									<SidebarTrigger className="ml-auto"/>
								</div>
							</SidebarMenuItem>
							<SidebarSeparator />

							{menuItems.map((item) => {
								const isActive = location.pathname === item.to
								return (
									<SidebarMenuItem key={item.to}>
										<SidebarMenuButton asChild isActive={isActive}>
											<Link to={item.to} className="flex items-center gap-2">
												{item.icon}
												<span>{item.label}</span>
											</Link>
										</SidebarMenuButton>
									</SidebarMenuItem>
								)
							})}
						</SidebarMenu>
					</SidebarGroup>
				</SidebarContent>
			</Sidebar>
			<SidebarInset>
                {children}
				<PageFooter />
			</SidebarInset>
		</SidebarProvider>
	)
}
