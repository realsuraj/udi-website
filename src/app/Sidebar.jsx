import { NavLink } from './Navigation.jsx';
import React, { useState, useEffect } from 'react';
import { Boxes, BriefcaseBusiness, ChevronDown, ClipboardCheck, Eye, FileChartColumn, LayoutDashboard, LogOut, MapPin, Package, PanelLeftClose, PanelLeftOpen, ReceiptIndianRupee, Route, Settings, ShieldCheck, Store, Warehouse, ChartNoAxesCombined, Tag } from 'lucide-react';
import { channels, trackerLink, trackerScope, zones } from '../modules/tnv-trackers/calendar/fieldCalendar.js';
import { modules } from '../modules/pick-and-mix/shared/modules.js';
import { compactSidebarQuery } from './workspaces.js';

const icons = { locations: MapPin, sales: ReceiptIndianRupee, products: Package, presence: BriefcaseBusiness };
function InventoryMenu({ view, collapsed }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (collapsed) setExpanded(false);
    else if (view) setExpanded(true);
  }, [view, collapsed]);

  return <div className="inventory-nav" onKeyDown={event => {
    if (event.key === 'Escape' && expanded) {
      setExpanded(false);
      event.currentTarget.querySelector('button').focus();
    }
  }}>
    <button type="button" className={`inventory-nav-toggle${view ? ' active' : ''}`} title="Inventory"
      aria-label="Inventory" aria-expanded={expanded} aria-controls="inventory-nav-links"
      onClick={() => setExpanded(open => !open)}>
      <Boxes aria-hidden="true" /><span>Inventory</span><ChevronDown className="inventory-nav-chevron" aria-hidden="true" />
    </button>
    <div id="inventory-nav-links" className="inventory-nav-links" hidden={!expanded}>
      <a href="#inventory-back-office" title="Back-office inventory" aria-current={view === 'back-office' ? 'page' : undefined}
        className={view === 'back-office' ? 'active' : ''} onClick={() => { if (collapsed) setExpanded(false); }}>
        <Warehouse aria-hidden="true" /><span>Back-office inventory</span>
      </a>
      <a href="#inventory-kiosk" title="Store inventory" aria-current={view === 'kiosk' ? 'page' : undefined}
        className={view === 'kiosk' ? 'active' : ''} onClick={() => { if (collapsed) setExpanded(false); }}>
        <Store aria-hidden="true" /><span>Store inventory</span>
      </a>
    </div>
  </div>;
}

function TrackerMenu({tracker,current,scope,collapsed,expandSidebar}) {
  const travel = tracker === 'travel';
  const title = travel ? 'Travel Tracker' : 'Store Visibility';
  const Icon = travel ? Route : Eye;
  const linksId = tracker + '-nav-links';
  const [expanded,setExpanded] = useState(current);
  const [openChannel,setOpenChannel] = useState(scope.channel);
  useEffect(() => {
    if (current) setExpanded(true);
    if (channels.includes(scope.channel)) setOpenChannel(scope.channel);
  }, [current, scope.channel]);

  function link(label, channel = '', zone = '') {
    const selected = current && (scope.channel ?? '') === channel && scope.zone === zone;
    return <a key={label} href={trackerLink(tracker,{channel,zone})} className={selected ? 'active' : undefined}
      aria-current={selected ? 'page' : undefined}>{label}</a>;
  }

  return <div>
    <button type="button" className={`inventory-nav-toggle${current ? ' active' : ''}`}
      aria-label={title} title={title}
      aria-expanded={expanded && !collapsed} aria-controls={linksId}
      onClick={() => {
        if (!current) {
          window.location.hash = trackerLink(tracker);
          if (collapsed) expandSidebar();
          setExpanded(true);
        } else if (collapsed) { expandSidebar(); setExpanded(true); }
        else setExpanded(value => !value);
      }}>
      <Icon aria-hidden="true" /><span>{title}</span>
      <ChevronDown className="inventory-nav-chevron" aria-hidden="true" />
    </button>
    <div id={linksId} className="inventory-nav-links tracker-nav-links" hidden={!expanded || collapsed}>
      {travel ? <>
        {link('All zones')}
        {zones.map(zone => link(zone,'',zone))}
      </> : <>
        {link('All store visibility')}
        {channels.map(channel => {
          const open = openChannel === channel;
          const id = 'visibility-zones-' + channel;
          return <div key={channel}>
            <button type="button" className={`inventory-nav-toggle${current && scope.channel === channel ? ' active' : ''}`}
              aria-expanded={open} aria-controls={id} onClick={() => setOpenChannel(open ? '' : channel)}>
              {channel}<ChevronDown className="inventory-nav-chevron" aria-hidden="true" />
            </button>
            <div id={id} className="inventory-nav-links" hidden={!open}>
              {link('All zones',channel)}
              {zones.map(zone => link(zone,channel,zone))}
            </div>
          </div>;
        })}
      </>}
    </div>
  </div>;
}

export default function Sidebar({ access, workspace, collapsed, setCollapsed, currentTrackerQuery,
  employeePage, settingsPage, inventoryView, themeSwitch, onSignOut }) {
  const { isSuperAdmin, isPromoterManager, isInventoryManager, isFinance, isAsm, isHo, isBrandManager, canTrack, canManageField, canUseFinance, managerPages, page } = access;
  const WorkspaceIcon = workspace === 'field_ops' ? MapPin : workspace === 'finance' ? ChartNoAxesCombined : LayoutDashboard;
  const sidebarAction = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">{isAsm ? 'Area Sales Manager' : isHo ? 'HO' : isBrandManager ? 'Brand Manager' : isFinance ? 'Finance' : isPromoterManager ? 'Promoter Manager' : isInventoryManager ? 'Inventory Manager' : 'UDI Management'}</span>
        <button type="button" className="sidebar-toggle" title={sidebarAction} aria-label={sidebarAction}
          aria-expanded={!collapsed} aria-controls="admin-navigation" onClick={() => setCollapsed(value => !value)}>
          {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
        </button>
      </div>
      {canTrack && canUseFinance && <label className="workspace-switch" title="Switch workspace">
        <span>Workspace</span>
        <WorkspaceIcon aria-hidden="true"/>
        <select aria-label="Workspace" value={workspace} onChange={event=>{
          window.location.hash = { operations:'dashboard', finance:'finance', field_ops:'field-dashboard' }[event.target.value];
          if (window.matchMedia(compactSidebarQuery).matches) setCollapsed(true);
        }}>
          <option value="operations">Pick &amp; Mix</option>
          <option value="finance">Finance</option>
          <option value="field_ops">TNV Trackers</option>
        </select>
      </label>}
      <nav id="admin-navigation" aria-label="Admin navigation" onClick={event => {
        if (event.target.closest('a') && window.matchMedia(compactSidebarQuery).matches) setCollapsed(true);
      }}>
        {workspace === 'finance' ? <>
            <NavLink page={page === 'finance-dashboard' ? 'finance' : page} value="finance" icon={FileChartColumn}>Finance records</NavLink>
          </> :
          workspace === 'field_ops' ? <>
            {!isBrandManager && <NavLink page={page} value="field-dashboard" icon={LayoutDashboard}>Dashboard</NavLink>}
            <div className="navlabel">Trackers</div>
            {(isBrandManager ? ['visibility'] : ['travel','visibility']).map(tracker =>
              <TrackerMenu key={tracker} tracker={tracker} current={page === tracker}
                scope={trackerScope(tracker,page === tracker ? currentTrackerQuery : '')}
                collapsed={collapsed} expandSidebar={() => setCollapsed(false)} />)}
            {canManageField && <><div className="navlabel">Master lists</div><NavLink page={page} value="brand-master" icon={Tag}>Brand Master</NavLink></>}
          </> : <>
        <NavLink page={page} value="dashboard" icon={LayoutDashboard}>Dashboard</NavLink>
        <div className="navlabel">Pick &amp; Mix</div>
        {Object.entries(modules).filter(([key]) => key !== 'promoters' && (!managerPages || managerPages.includes(key))).map(([key, module]) =>
          <React.Fragment key={key}>
            {key === 'products' && <InventoryMenu view={inventoryView} collapsed={collapsed} />}
            <NavLink page={employeePage ? 'presence' : page} value={key} icon={icons[key]}>{module.title}</NavLink>
          </React.Fragment>
        )}
        {isSuperAdmin && <>
          <NavLink page={page} value="inventory-management" icon={ClipboardCheck}>Management</NavLink>
          <NavLink page={page} value="incentives" icon={ReceiptIndianRupee}>Incentives</NavLink>
        </>}
        </>}
        {isSuperAdmin && <>
          <div className="navlabel">Administration</div>
          {workspace === 'field_ops' && <NavLink page={page} value="field-approvals" icon={ClipboardCheck}>Account approvals</NavLink>}
          <NavLink page={['users', 'field-users'].includes(page) ? 'admins' : page} value="admins" icon={ShieldCheck}>Admins</NavLink>
          <NavLink page={settingsPage ? 'settings' : page} value="settings" icon={Settings}>Settings</NavLink>
        </>}
      </nav>
      <footer className="sidebar-footer">
        {themeSwitch}
        <button type="button" className="sidebar-signout" title="Sign out" aria-label="Sign out" onClick={onSignOut}><LogOut aria-hidden="true" /><span>Sign out</span></button>
      </footer>
    </aside>;
}
