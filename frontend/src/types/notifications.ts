export interface NotificationItem {
 id: string;
 type: string;
 category: string;
 title: string;
 message: string;
 href: string;
 isRead: boolean;
 readAt: string | null;
 createdAt: string | null;
}

export interface NotificationListResponse {
 items: NotificationItem[];
 unreadCount: number;
 total: number;
 page: number;
 hasMore: boolean;
}

export interface NotificationUnreadCountResponse {
 unreadCount: number;
}
