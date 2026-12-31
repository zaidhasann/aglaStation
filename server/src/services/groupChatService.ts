import crypto from 'crypto';
import { sanitizeInput } from './moderation';
import { CONFIG } from '../config';

export interface GroupRoom {
  groupId: string;
  name: string;
  inviteCode: string;
  isCommunity: boolean;
  members: Set<string>; // socketIds
}

export class GroupChatService {
  private groups: Map<string, GroupRoom> = new Map();
  private inviteToGroupId: Map<string, string> = new Map();

  constructor() {
    // Permanent Delhi Metro Community room
    const community: GroupRoom = {
      groupId: 'community-delhi-metro',
      name: 'Delhi Metro Community',
      inviteCode: 'DELHI',
      isCommunity: true,
      members: new Set(),
    };
    this.groups.set(community.groupId, community);
    this.inviteToGroupId.set(community.inviteCode, community.groupId);
  }

  public createGroup(rawName: string, creatorSocketId: string): { group: GroupRoom } | { error: string } {
    const { cleanText, isFlagged } = sanitizeInput(rawName, 40);
    if (!cleanText || isFlagged) {
      return { error: 'Please choose an appropriate group name.' };
    }
    const groupId = `grp_${crypto.randomBytes(4).toString('hex')}`;
    const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    const group: GroupRoom = {
      groupId,
      name: cleanText,
      inviteCode,
      isCommunity: false,
      members: new Set([creatorSocketId]),
    };
    this.groups.set(groupId, group);
    this.inviteToGroupId.set(inviteCode, groupId);
    return { group };
  }

  public joinByInvite(inviteCode: string, socketId: string): { group: GroupRoom } | { error: string } {
    const groupId = this.inviteToGroupId.get(inviteCode.trim().toUpperCase());
    if (!groupId) return { error: 'Invalid group invite code.' };
    const group = this.groups.get(groupId);
    if (!group) return { error: 'Group no longer exists.' };
    if (!group.isCommunity && group.members.size >= 20 && !group.members.has(socketId)) {
      return { error: 'Group is full (max 20 riders).' };
    }
    group.members.add(socketId);
    return { group };
  }

  public leaveGroup(groupId: string, socketId: string): void {
    const group = this.groups.get(groupId);
    if (!group) return;
    group.members.delete(socketId);
    if (!group.isCommunity && group.members.size === 0) {
      this.inviteToGroupId.delete(group.inviteCode);
      this.groups.delete(groupId);
    }
  }

  public removeSocketFromAllGroups(socketId: string): void {
    for (const groupId of Array.from(this.groups.keys())) {
      this.leaveGroup(groupId, socketId);
    }
  }

  public getGroup(groupId: string): GroupRoom | undefined {
    return this.groups.get(groupId);
  }

  public sanitizeGroupMessage(text: string): { cleanText: string; isFlagged: boolean } {
    return sanitizeInput(text, CONFIG.MAX_MESSAGE_LENGTH);
  }

  public listGroupsForSocket(socketId: string) {
    return Array.from(this.groups.values())
      .filter((g) => g.isCommunity || g.members.has(socketId))
      .map((g) => ({
        groupId: g.groupId,
        name: g.name,
        inviteCode: g.inviteCode,
        isCommunity: g.isCommunity,
        memberCount: g.members.size,
      }));
  }
}
