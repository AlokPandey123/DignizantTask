export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER';
  orgId: string;
}

export interface Organization {
  id: string;
  name: string;
}

export interface Group {
  _id: string;
  name: string;
  orgId: string;
  members: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  _id: string;
  content: string;
  groupId: string;
  senderId: {
    _id: string;
    name: string;
    email: string;
  };
  orgId: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrgUser {
  _id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MEMBER';
}
