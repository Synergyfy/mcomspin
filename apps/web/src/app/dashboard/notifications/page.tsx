'use client';

import React from 'react';
import {
  useBusinessNotifications,
  useMarkAllBusinessNotificationsRead,
  useMarkBusinessNotificationRead,
} from '@/services/business';

export default function NotificationsPage() {
  const notificationsQuery = useBusinessNotifications();
  const markRead = useMarkBusinessNotificationRead();
  const markAllRead = useMarkAllBusinessNotificationsRead();

  const data = notificationsQuery.data;
  const notifications = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  const unreadCount = notifications.filter((notification: any) => !notification.isRead).length;

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-20">
      <header>
        <h2 className="text-2xl font-bold text-[#1a1a1a]">Notifications</h2>
        <p className="mt-1 text-[#888]">Notifications for your signed-in business account.</p>
      </header>

      <section className="rounded-3xl border border-[#eee] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#1a1a1a]">Your inbox</h3>
            <p className="mt-1 text-xs text-[#888]">{unreadCount} unread</p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="text-xs font-bold text-[#f97316] disabled:opacity-50"
            >
              {markAllRead.isPending ? 'Marking…' : 'Mark all as read'}
            </button>
          )}
        </div>

        {notificationsQuery.isLoading ? (
          <p className="text-sm text-[#888]">Loading your notifications…</p>
        ) : notificationsQuery.isError ? (
          <p role="alert" className="text-sm text-red-600">Could not load your notifications.</p>
        ) : notifications.length === 0 ? (
          <p className="rounded-2xl bg-[#f8f8f7] px-5 py-6 text-sm text-[#888]">You don’t have any notifications yet.</p>
        ) : (
          <ul className="divide-y divide-[#eee]">
            {notifications.map((notification: any) => (
              <li key={notification.id} className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className={`text-sm ${notification.isRead ? 'font-semibold text-[#555]' : 'font-bold text-[#1a1a1a]'}`}>
                    {notification.title}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[#666]">{notification.body}</p>
                  {notification.createdAt && (
                    <time className="mt-2 block text-[11px] text-[#aaa]">
                      {new Date(notification.createdAt).toLocaleString()}
                    </time>
                  )}
                </div>
                {!notification.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(notification.id)}
                    disabled={markRead.isPending}
                    className="shrink-0 rounded-lg border border-[#eee] px-3 py-1.5 text-[11px] font-bold text-[#777] hover:bg-[#f8f8f7] disabled:opacity-50"
                  >
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}
