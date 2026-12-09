'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import {
  useBusinessProfile,
  useUpdateBusinessProfile,
  useUpdateBusinessSettings,
  useBusinessNotificationPreferences,
  useUpdateBusinessNotificationPreferences,
  useBusinessSecurity,
  useUpdateBusinessPassword,
  useLogoutBusinessDevices,
} from '@/services/business';

type Tab = 'Profile' | 'Branding' | 'Notifications' | 'Security';
interface NotificationPreference {
  channel: string;
  type: string;
  enabled: boolean;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('Profile');
  const { data: profile, isLoading, isError: profileQueryError } = useBusinessProfile();
  const updateProfile = useUpdateBusinessProfile();
  const updateSettings = useUpdateBusinessSettings();
  const { data: notificationData, isLoading: notificationsLoading, isError: notificationsError } = useBusinessNotificationPreferences();
  const updateNotifications = useUpdateBusinessNotificationPreferences();
  const { data: security, isLoading: securityLoading, isError: securityError } = useBusinessSecurity();
  const updatePassword = useUpdateBusinessPassword();
  const logoutDevices = useLogoutBusinessDevices();

  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [brandingError, setBrandingError] = useState('');
  const [brandingSuccess, setBrandingSuccess] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [securityMessage, setSecurityMessage] = useState('');
  const [securityErrorMessage, setSecurityErrorMessage] = useState('');
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });

  const nameRef = useRef<HTMLInputElement>(null);
  const industryRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const colorRef = useRef<HTMLInputElement>(null);

  const notificationPreferences: NotificationPreference[] = Array.isArray(notificationData)
    ? notificationData
    : [];

  const handleSaveProfile = () => {
    setProfileError('');
    setProfileSuccess('');
    updateProfile.mutate(
      {
        name: nameRef.current?.value,
        industry: industryRef.current?.value,
        contactPhone: phoneRef.current?.value,
        contactEmail: emailRef.current?.value,
        description: descRef.current?.value,
      },
      {
        onSuccess: () => setProfileSuccess('Profile saved.'),
        onError: (err: any) => setProfileError(err?.response?.data?.message ?? 'Failed to save profile'),
      },
    );
  };

  const handleSaveBranding = () => {
    setBrandingError('');
    setBrandingSuccess('');
    const primaryColor = colorRef.current?.value.trim();
    if (!primaryColor) {
      setBrandingError('Enter a primary brand colour before saving.');
      return;
    }
    updateSettings.mutate(
      { branding: { colours: { primaryColor } } },
      {
        onSuccess: () => setBrandingSuccess('Branding saved.'),
        onError: (err: any) => setBrandingError(err?.response?.data?.message ?? 'Failed to save branding'),
      },
    );
  };

  const saveNotificationPreference = (preference: NotificationPreference) => {
    setNotificationMessage('');
    updateNotifications.mutate(
      notificationPreferences.map((item) => ({
        channel: item.channel,
        type: item.type,
        enabled: item.channel === preference.channel && item.type === preference.type
          ? !item.enabled
          : item.enabled,
      })),
      {
        onSuccess: () => setNotificationMessage('Notification preference saved.'),
        onError: () => setNotificationMessage('Could not save this notification preference.'),
      },
    );
  };

  const handleSavePassword = () => {
    setSecurityMessage('');
    setSecurityErrorMessage('');
    if (passwords.next !== passwords.confirm) {
      setSecurityErrorMessage('The new passwords do not match.');
      return;
    }
    updatePassword.mutate(
      { currentPassword: passwords.current, newPassword: passwords.next },
      {
        onSuccess: () => {
          setPasswords({ current: '', next: '', confirm: '' });
          setSecurityMessage('Password updated.');
        },
        onError: (err: any) => setSecurityErrorMessage(err?.response?.data?.message ?? 'Failed to update password.'),
      },
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-[#1a1a1a]">Business Settings</h2>
        <p className="text-[#888] mt-1">Manage your business profile, branding, and account security.</p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#f5f5f3] rounded-2xl w-fit">
        {(['Profile', 'Branding', 'Notifications', 'Security'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2 rounded-xl text-[13px] font-bold transition-all ${
              activeTab === tab 
                ? 'bg-white text-[#f97316] shadow-sm' 
                : 'text-[#aaa] hover:text-[#666]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {/* Profile Tab */}
          {activeTab === 'Profile' && (
            <section className="bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm space-y-8">
              {isLoading ? (
                <div className="animate-pulse space-y-6">
                  <div className="h-6 w-40 bg-[#f0f0f0] rounded" />
                  <div className="grid grid-cols-2 gap-6">
                    <div className="h-12 bg-[#f0f0f0] rounded-2xl" />
                    <div className="h-12 bg-[#f0f0f0] rounded-2xl" />
                    <div className="h-24 bg-[#f0f0f0] rounded-2xl col-span-2" />
                    <div className="h-12 bg-[#f0f0f0] rounded-2xl" />
                    <div className="h-12 bg-[#f0f0f0] rounded-2xl" />
                  </div>
                </div>
              ) : (
              <>
              {profileQueryError && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">Could not load the business profile.</div>}
              {profileError && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">{profileError}</div>}
              {profileSuccess && <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-[13px] font-medium">{profileSuccess}</div>}
              <h3 className="text-lg font-bold text-[#1a1a1a]">Business Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Business Name</label>
                  <input type="text" ref={nameRef} defaultValue={profile?.businessName ?? ""} className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none focus:border-[#f97316] transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Industry</label>
                  <input ref={industryRef} type="text" defaultValue={profile?.industry ?? ''} className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none" />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Description</label>
                  <textarea ref={descRef} defaultValue={profile?.description ?? ""} className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none focus:border-[#f97316] transition-all h-24 resize-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Phone</label>
                  <input type="text" ref={phoneRef} defaultValue={profile?.contactPhone ?? ''} className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none focus:border-[#f97316] transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Email</label>
                  <input type="email" ref={emailRef} defaultValue={profile?.contactEmail ?? ''} className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none focus:border-[#f97316] transition-all" />
                </div>
              </div>
              <div className="flex justify-end pt-4">
                <button onClick={handleSaveProfile} disabled={updateProfile.isPending} className="px-8 py-3 bg-[#1a1a1a] text-white rounded-2xl font-bold text-[13px] hover:bg-[#f97316] transition-all shadow-lg disabled:opacity-50">{updateProfile.isPending ? 'Saving...' : 'Save Changes'}</button>
              </div>
              </>
              )}
            </section>
          )}

          {/* Branding Tab */}
          {activeTab === 'Branding' && (
            <section className="bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm space-y-8">
              <h3 className="text-lg font-bold text-[#1a1a1a]">Visual Identity</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Business Logo</label>
                  <div className="aspect-square w-32 bg-[#fafaf9] border border-[#eee] rounded-[32px] flex items-center justify-center text-center p-4">
                    <span className="text-[10px] font-medium text-[#888]">Logo upload is not available yet.</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Primary Brand Colour</label>
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#f97316] shadow-lg shadow-[#f97316]/20 border-4 border-white" />
                    <input
                      type="text"
                      ref={colorRef}
                      defaultValue={(profile as any)?.metadata?.branding?.colours?.primaryColor ?? ''}
                      placeholder="#RRGGBB"
                      className="flex-1 bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] font-mono outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <label className="text-[11px] font-bold text-[#aaa] uppercase tracking-widest">Storefront Banner</label>
                <div className="h-40 w-full bg-[#fafaf9] border border-[#eee] rounded-[32px] flex items-center justify-center text-center p-4">
                   <span className="text-[11px] font-medium text-[#888]">Banner upload is not available yet.</span>
                </div>
              </div>
              {brandingError && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">{brandingError}</div>}
              {brandingSuccess && <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-[13px] font-medium">{brandingSuccess}</div>}
              <div className="flex justify-end pt-4">
                <button onClick={handleSaveBranding} disabled={updateSettings.isPending} className="px-8 py-3 bg-[#1a1a1a] text-white rounded-2xl font-bold text-[13px] hover:bg-[#f97316] transition-all shadow-lg disabled:opacity-50">{updateSettings.isPending ? 'Saving...' : 'Save Branding'}</button>
              </div>
            </section>
          )}

          {/* Notifications Tab */}
          {activeTab === 'Notifications' && (
             <section className="bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm space-y-8">
              <h3 className="text-lg font-bold text-[#1a1a1a]">Notification Preferences</h3>
              <div className="space-y-6">
                {notificationsLoading && <p className="text-sm text-[#888]">Loading notification preferences...</p>}
                {notificationsError && <p className="text-sm text-red-600">Could not load notification preferences.</p>}
                {!notificationsLoading && !notificationsError && notificationPreferences.length === 0 && (
                  <p className="text-sm text-[#888]">No notification preferences are configured for this account.</p>
                )}
                {notificationPreferences.map((preference) => (
                  <div key={`${preference.channel}-${preference.type}`} className="flex items-center justify-between py-4 border-b border-[#f5f5f3] last:border-0">
                    <div>
                      <p className="text-[14px] font-bold text-[#1a1a1a] capitalize">{preference.type} via {preference.channel}</p>
                    </div>
                    <button
                      onClick={() => saveNotificationPreference(preference)}
                      disabled={updateNotifications.isPending}
                      aria-pressed={preference.enabled}
                      className={`w-11 h-6 flex items-center rounded-full px-1 transition-colors disabled:opacity-50 ${preference.enabled ? 'bg-[#f97316]' : 'bg-[#e2e2e0]'}`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-sm transform transition-transform ${preference.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                  </div>
                ))}
              </div>
              {notificationMessage && (
                <p className={`text-sm ${notificationMessage.startsWith('Could not') ? 'text-red-600' : 'text-green-700'}`}>
                  {notificationMessage}
                </p>
              )}
            </section>
          )}

          {/* Security Tab */}
          {activeTab === 'Security' && (
            <section className="bg-white rounded-[40px] border border-[#eee] p-8 shadow-sm space-y-8">
              <h3 className="text-lg font-bold text-[#1a1a1a]">Security & Access</h3>
              <div className="space-y-6">
                <div className="p-6 bg-[#fafaf9] rounded-[32px] border border-[#f0f0ee] flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center border border-[#eee] text-xl">🔐</div>
                    <div>
                      <p className="text-[14px] font-bold text-[#1a1a1a]">Two-Factor Authentication</p>
                      <p className="text-[12px] text-[#888]">Two-factor authentication is not supported by the account API.</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[#888]">Unavailable</span>
                </div>

                <div className="space-y-4 pt-4 border-t border-[#f5f5f3]">
                  <h4 className="text-[12px] font-bold text-[#aaa] uppercase tracking-widest">Change Password</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <input
                      type="password"
                      autoComplete="current-password"
                      placeholder="Current Password"
                      value={passwords.current}
                      onChange={(event) => setPasswords((current) => ({ ...current, current: event.target.value }))}
                      className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="New Password"
                      value={passwords.next}
                      onChange={(event) => setPasswords((current) => ({ ...current, next: event.target.value }))}
                      className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Confirm New Password"
                      value={passwords.confirm}
                      onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))}
                      className="w-full bg-[#fafaf9] border border-[#f0f0ee] rounded-2xl px-4 py-3 text-[14px] outline-none"
                    />
                  </div>
                  {securityErrorMessage && <p className="text-sm text-red-600">{securityErrorMessage}</p>}
                  {securityMessage && <p className="text-sm text-green-700">{securityMessage}</p>}
                  <button
                    onClick={handleSavePassword}
                    disabled={updatePassword.isPending || !passwords.current || !passwords.next || !passwords.confirm}
                    className="px-8 py-3 bg-[#1a1a1a] text-white rounded-2xl font-bold text-[13px] hover:bg-[#f97316] transition-all disabled:opacity-50"
                  >
                    {updatePassword.isPending ? 'Updating...' : 'Update Password'}
                  </button>
                </div>

                <div className="pt-8 border-t border-[#f5f5f3]">
                  <div className="flex items-center justify-between mb-4 gap-4">
                    <h4 className="text-[12px] font-bold text-[#aaa] uppercase tracking-widest">Active Sessions</h4>
                    <button
                      onClick={() => {
                        setSecurityMessage('');
                        setSecurityErrorMessage('');
                        logoutDevices.mutate(undefined, {
                          onSuccess: () => setSecurityMessage('Other active sessions were signed out.'),
                          onError: () => setSecurityErrorMessage('Could not sign out other devices.'),
                        });
                      }}
                      disabled={logoutDevices.isPending}
                      className="text-[11px] font-bold text-red-600 hover:underline disabled:opacity-50"
                    >
                      {logoutDevices.isPending ? 'Signing out...' : 'Sign out all devices'}
                    </button>
                  </div>
                  <div className="space-y-3">
                    {securityLoading && <p className="text-sm text-[#888]">Loading active sessions...</p>}
                    {securityError && <p className="text-sm text-red-600">Could not load active sessions.</p>}
                    {!securityLoading && !securityError && !security?.recentSessions?.length && (
                      <p className="text-sm text-[#888]">No active sessions are reported.</p>
                    )}
                    {(security?.recentSessions ?? []).map((session: any) => (
                      <div key={session.id} className="flex justify-between items-center text-[13px] gap-4">
                        <div className="flex items-center gap-2">
                          <span className="text-[#1a1a1a] font-medium">
                            {session.deviceInfo || session.userAgent || 'Device details unavailable'}
                          </span>
                          <span className="px-2 py-0.5 bg-green-100 text-green-600 text-[9px] font-bold rounded-md">ACTIVE</span>
                        </div>
                        <span className="text-[#aaa]">
                          {session.lastActivityAt ? new Date(session.lastActivityAt).toLocaleString() : 'Time unavailable'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Account Summary Sidebar */}
        <div className="space-y-8">
          <section className="bg-[#1a1a1a] rounded-[40px] p-8 text-white">
            <h3 className="text-lg font-bold mb-6">Account Status</h3>
            <div className="space-y-6">
              <div>
                <p className="text-[11px] font-bold text-white/40 uppercase tracking-widest">Subscription</p>
                <Link href="/dashboard/billing" className="text-[15px] font-bold mt-1 inline-block underline">View billing details</Link>
              </div>
              <div>
                <p className="text-[11px] font-bold text-white/40 uppercase tracking-widest">Member Since</p>
                <p className="text-[15px] font-bold mt-1">
                  {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'Not available'}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
