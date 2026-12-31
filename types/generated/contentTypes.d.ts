import type { Schema, Struct } from '@strapi/strapi';

export interface AdminApiToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_tokens';
  info: {
    description: '';
    displayName: 'Api Token';
    name: 'Api Token';
    pluralName: 'api-tokens';
    singularName: 'api-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    adminPermissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::permission'
    >;
    adminUserOwner: Schema.Attribute.Relation<'manyToOne', 'admin::user'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    encryptedKey: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    expiresAt: Schema.Attribute.DateTime;
    kind: Schema.Attribute.Enumeration<['content-api', 'admin']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'content-api'>;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.Enumeration<['read-only', 'full-access', 'custom']> &
      Schema.Attribute.DefaultTo<'read-only'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminApiTokenPermission extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_token_permissions';
  info: {
    description: '';
    displayName: 'API Token Permission';
    name: 'API Token Permission';
    pluralName: 'api-token-permissions';
    singularName: 'api-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminAuditLog extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_audit_logs';
  info: {
    displayName: 'Audit Log';
    pluralName: 'audit-logs';
    singularName: 'audit-log';
  };
  options: {
    draftAndPublish: false;
    timestamps: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date: Schema.Attribute.DateTime & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::audit-log'> &
      Schema.Attribute.Private;
    payload: Schema.Attribute.JSON;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<'oneToOne', 'admin::user'>;
  };
}

export interface AdminPermission extends Struct.CollectionTypeSchema {
  collectionName: 'admin_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'Permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    actionParameters: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    apiToken: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    conditions: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<[]>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::permission'> &
      Schema.Attribute.Private;
    properties: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<'manyToOne', 'admin::role'>;
    subject: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminRole extends Struct.CollectionTypeSchema {
  collectionName: 'admin_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'Role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::role'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<'oneToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<'manyToMany', 'admin::user'>;
  };
}

export interface AdminSession extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_sessions';
  info: {
    description: 'Session Manager storage';
    displayName: 'Session';
    name: 'Session';
    pluralName: 'sessions';
    singularName: 'session';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
    i18n: {
      localized: false;
    };
  };
  attributes: {
    absoluteExpiresAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    childId: Schema.Attribute.String & Schema.Attribute.Private;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    deviceId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    expiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::session'> &
      Schema.Attribute.Private;
    metadata: Schema.Attribute.JSON & Schema.Attribute.Private;
    origin: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    sessionId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique;
    status: Schema.Attribute.String & Schema.Attribute.Private;
    type: Schema.Attribute.String & Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    userId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_tokens';
  info: {
    description: '';
    displayName: 'Transfer Token';
    name: 'Transfer Token';
    pluralName: 'transfer-tokens';
    singularName: 'transfer-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    expiresAt: Schema.Attribute.DateTime;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferTokenPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_token_permissions';
  info: {
    description: '';
    displayName: 'Transfer Token Permission';
    name: 'Transfer Token Permission';
    pluralName: 'transfer-token-permissions';
    singularName: 'transfer-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::transfer-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminUser extends Struct.CollectionTypeSchema {
  collectionName: 'admin_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'User';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    apiTokens: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    blocked: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    firstname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    isActive: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    lastname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::user'> &
      Schema.Attribute.Private;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    preferedLanguage: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    registrationToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordTokenExpiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Private;
    roles: Schema.Attribute.Relation<'manyToMany', 'admin::role'> &
      Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String;
  };
}

export interface ApiActivityLogActivityLog extends Struct.CollectionTypeSchema {
  collectionName: 'activity_logs';
  info: {
    displayName: 'Activity Log';
    pluralName: 'activity-logs';
    singularName: 'activity-log';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    actionType: Schema.Attribute.Enumeration<
      [
        'create',
        'update',
        'delete',
        'approve',
        'rejected',
        'checkin',
        'buyMembership',
      ]
    >;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    entityId: Schema.Attribute.String;
    entityName: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::activity-log.activity-log'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users_permissions_user: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
  };
}

export interface ApiAdminActivityLogAdminActivityLog
  extends Struct.CollectionTypeSchema {
  collectionName: 'admin_activity_logs';
  info: {
    displayName: 'admin-activity-logs';
    pluralName: 'admin-activity-logs';
    singularName: 'admin-activity-log';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    actionType: Schema.Attribute.Enumeration<
      ['create', 'update', 'delete', 'approve', 'rejected']
    >;
    category: Schema.Attribute.Enumeration<
      [
        'club_contract',
        'club_owner',
        'club_services',
        'club_facilities',
        'global_pricing',
      ]
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    entityId: Schema.Attribute.String;
    entityName: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::admin-activity-log.admin-activity-log'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users_permissions_user: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
  };
}

export interface ApiClientActivityLogClientActivityLog
  extends Struct.CollectionTypeSchema {
  collectionName: 'client_activity_logs';
  info: {
    displayName: 'client-activity-logs';
    pluralName: 'client-activity-logs';
    singularName: 'client-activity-log';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    actionType: Schema.Attribute.Enumeration<['buy-membership', 'checkin']>;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    entityId: Schema.Attribute.String;
    entityName: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-activity-log.client-activity-log'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClientCheckinClientCheckin
  extends Struct.CollectionTypeSchema {
  collectionName: 'client_checkins';
  info: {
    displayName: 'client-checkin';
    pluralName: 'client-checkins';
    singularName: 'client-checkin';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    checkinTime: Schema.Attribute.DateTime;
    checkinType: Schema.Attribute.Enumeration<['membership', 'trial']>;
    checkoutTime: Schema.Attribute.DateTime;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    gym_membership: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-membership.gym-membership'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-checkin.client-checkin'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClientDetailClientDetail
  extends Struct.CollectionTypeSchema {
  collectionName: 'client_details';
  info: {
    displayName: 'Client-Detail';
    pluralName: 'client-details';
    singularName: 'client-detail';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::activity-log.activity-log'
    >;
    client_activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-activity-log.client-activity-log'
    >;
    client_checkins: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-checkin.client-checkin'
    >;
    clientId: Schema.Attribute.String & Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_of_birth: Schema.Attribute.Date;
    email: Schema.Attribute.Email;
    faceSimilarity: Schema.Attribute.Decimal;
    favorites: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-owner.club-owner'
    >;
    gender: Schema.Attribute.String;
    governmentId: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios'
    >;
    gym_memberships: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-membership.gym-membership'
    >;
    gym_trials: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-trial.gym-trial'
    >;
    height: Schema.Attribute.String;
    latitude: Schema.Attribute.String;
    local_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-subscription.local-subscription'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-detail.client-detail'
    > &
      Schema.Attribute.Private;
    longitude: Schema.Attribute.String;
    membership_payments: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-payment.membership-payment'
    >;
    name: Schema.Attribute.String;
    outdoor_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::outdoor-subscription.outdoor-subscription'
    >;
    phoneNumber: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    read_by_admins: Schema.Attribute.JSON;
    selfieUpload: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    weight: Schema.Attribute.String;
  };
}

export interface ApiClubFacilityClubFacility
  extends Struct.CollectionTypeSchema {
  collectionName: 'club_facilities';
  info: {
    displayName: 'club-facilities';
    pluralName: 'club-facilities';
    singularName: 'club-facility';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owners: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-facility.club-facility'
    > &
      Schema.Attribute.Private;
    logo: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    name: Schema.Attribute.String;
    pending_club_owners: Schema.Attribute.Relation<
      'manyToMany',
      'api::pending-club-owner.pending-club-owner'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClubOwnerActivityLogClubOwnerActivityLog
  extends Struct.CollectionTypeSchema {
  collectionName: 'club_owner_activity_logs';
  info: {
    displayName: 'club-owner-activity-logs';
    pluralName: 'club-owner-activity-logs';
    singularName: 'club-owner-activity-log';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    actionType: Schema.Attribute.Enumeration<['CREATE', 'UPDATE', 'DELETE']>;
    category: Schema.Attribute.Enumeration<
      ['profile', 'membership_plans', 'subscriptions', 'holidays']
    >;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    entityId: Schema.Attribute.String;
    entityName: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner-activity-log.club-owner-activity-log'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClubOwnerDocumentClubOwnerDocument
  extends Struct.CollectionTypeSchema {
  collectionName: 'club_owner_documents';
  info: {
    displayName: 'Club-Owner-Documents';
    pluralName: 'club-owner-documents';
    singularName: 'club-owner-document';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    documentName: Schema.Attribute.String;
    File: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner-document.club-owner-document'
    > &
      Schema.Attribute.Private;
    pending_club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::pending-club-owner.pending-club-owner'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClubOwnerClubOwner extends Struct.CollectionTypeSchema {
  collectionName: 'club_owners';
  info: {
    displayName: 'Club-Owner';
    pluralName: 'club-owners';
    singularName: 'club-owner';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::activity-log.activity-log'
    >;
    city: Schema.Attribute.String;
    client_checkins: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-checkin.client-checkin'
    >;
    club_facilities: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-facility.club-facility'
    >;
    club_owner_activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner-activity-log.club-owner-activity-log'
    >;
    club_owner_documents: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner-document.club-owner-document'
    >;
    club_photos: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-photo.club-photo'
    >;
    club_services: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-service.club-service'
    >;
    clubAddress: Schema.Attribute.String;
    clubCategory: Schema.Attribute.Enumeration<['Basic', 'Premium', 'Luxury']>;
    clubId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    clubName: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    dailyTrialLimit: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<3>;
    email: Schema.Attribute.Email;
    facilities: Schema.Attribute.JSON;
    favorited_by: Schema.Attribute.Relation<
      'manyToMany',
      'api::client-detail.client-detail'
    >;
    gstNumber: Schema.Attribute.String;
    gym_contracts: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract.gym-contract'
    >;
    gym_trials: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-trial.gym-trial'
    >;
    holdidays: Schema.Attribute.Relation<'oneToMany', 'api::holdiday.holdiday'>;
    isTrialEnabled: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    latitude: Schema.Attribute.String;
    local_membership_plans: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-membership-plan.local-membership-plan'
    >;
    local_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-subscription.local-subscription'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner.club-owner'
    > &
      Schema.Attribute.Private;
    logo: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    longitude: Schema.Attribute.String;
    ownerName: Schema.Attribute.String;
    payoutAccountDetails: Schema.Attribute.JSON & Schema.Attribute.Private;
    payoutAdminNotes: Schema.Attribute.Text & Schema.Attribute.Private;
    payoutFailureReason: Schema.Attribute.Text & Schema.Attribute.Private;
    payoutLastSyncedAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    payoutOnboardingStartedAt: Schema.Attribute.DateTime &
      Schema.Attribute.Private;
    payoutRequiredAction: Schema.Attribute.Text & Schema.Attribute.Private;
    payoutRequirements: Schema.Attribute.JSON & Schema.Attribute.Private;
    payoutSubmittedAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    payoutVerificationStatus: Schema.Attribute.Enumeration<
      ['incomplete', 'under_review', 'needs_changes', 'failed', 'payout_ready']
    > &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<'incomplete'>;
    payoutVerifiedAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    phoneNumber: Schema.Attribute.String;
    pincode: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    razorpayAccountStatus: Schema.Attribute.String & Schema.Attribute.Private;
    razorpayProductId: Schema.Attribute.String & Schema.Attribute.Private;
    razorpayProductStatus: Schema.Attribute.String & Schema.Attribute.Private;
    razorpayRouteAccountId: Schema.Attribute.String & Schema.Attribute.Private;
    razorpayStakeholderId: Schema.Attribute.String & Schema.Attribute.Private;
    read_by_admins: Schema.Attribute.JSON;
    sendNotifications: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    services: Schema.Attribute.JSON;
    state: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    weekdayScheduling: Schema.Attribute.JSON;
  };
}

export interface ApiClubPhotoClubPhoto extends Struct.CollectionTypeSchema {
  collectionName: 'club_photos';
  info: {
    displayName: 'club-photo';
    pluralName: 'club-photos';
    singularName: 'club-photo';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    imageInfo: Schema.Attribute.String;
    images: Schema.Attribute.Media<'images', true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-photo.club-photo'
    > &
      Schema.Attribute.Private;
    pending_club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::pending-club-owner.pending-club-owner'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiClubServiceClubService extends Struct.CollectionTypeSchema {
  collectionName: 'club_services';
  info: {
    displayName: 'club-services';
    pluralName: 'club-services';
    singularName: 'club-service';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owners: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-service.club-service'
    > &
      Schema.Attribute.Private;
    logo: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    name: Schema.Attribute.String;
    pending_club_owners: Schema.Attribute.Relation<
      'manyToMany',
      'api::pending-club-owner.pending-club-owner'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiCommissionTransactionCommissionTransaction
  extends Struct.CollectionTypeSchema {
  collectionName: 'commission_transactions';
  info: {
    displayName: 'commission-transactions';
    pluralName: 'commission-transactions';
    singularName: 'commission-transaction';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    capturedAt: Schema.Attribute.DateTime;
    commissionAmount: Schema.Attribute.Decimal;
    commissionMode: Schema.Attribute.Enumeration<
      ['default', 'custom', 'promotion']
    >;
    commissionRate: Schema.Attribute.Decimal;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    customerPrice: Schema.Attribute.Decimal;
    fitfobCgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    fitfobGstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    fitfobGstRate: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<18>;
    fitfobNetEarnings: Schema.Attribute.Decimal;
    fitfobSgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gym_contract: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-contract.gym-contract'
    >;
    gym_membership: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-membership.gym-membership'
    >;
    gym_promotion: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-promotion.gym-promotion'
    >;
    gymCgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstRate: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstRegistered: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    gymPayout: Schema.Attribute.Decimal;
    gymPayoutBeforeGst: Schema.Attribute.Decimal;
    gymSgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::commission-transaction.commission-transaction'
    > &
      Schema.Attribute.Private;
    notes: Schema.Attribute.Text;
    paymentStatus: Schema.Attribute.Enumeration<['pending', 'paid', 'failed']> &
      Schema.Attribute.DefaultTo<'pending'>;
    payout_settlements: Schema.Attribute.Relation<
      'oneToMany',
      'api::payout-settlement.payout-settlement'
    >;
    payoutError: Schema.Attribute.Text & Schema.Attribute.Private;
    payoutStatus: Schema.Attribute.Enumeration<
      ['pending', 'transferred', 'failed', 'partially_settled', 'settled']
    > &
      Schema.Attribute.DefaultTo<'pending'>;
    promotionApplied: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    providerOrderId: Schema.Attribute.String;
    providerPaymentId: Schema.Attribute.String;
    providerTransferId: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    transactionStatus: Schema.Attribute.Enumeration<
      ['pending', 'paid', 'failed']
    >;
    transferredAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiDeviceTokenDeviceToken extends Struct.CollectionTypeSchema {
  collectionName: 'device_tokens';
  info: {
    displayName: 'device-token';
    pluralName: 'device-tokens';
    singularName: 'device-token';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    lastUsedAt: Schema.Attribute.DateTime;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::device-token.device-token'
    > &
      Schema.Attribute.Private;
    platform: Schema.Attribute.Enumeration<['web', 'android', 'ios']>;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Text & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users_permissions_user: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
  };
}

export interface ApiGeminiApiKeyGeminiApiKey extends Struct.SingleTypeSchema {
  collectionName: 'gemini_api_keys';
  info: {
    displayName: 'gemini-api-key';
    pluralName: 'gemini-api-keys';
    singularName: 'gemini-api-key';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    key: Schema.Attribute.Text;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gemini-api-key.gemini-api-key'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiGymContractPlanRateGymContractPlanRate
  extends Struct.CollectionTypeSchema {
  collectionName: 'gym_contract_plan_rates';
  info: {
    displayName: 'gym-contract-plan-rate';
    pluralName: 'gym-contract-plan-rates';
    singularName: 'gym-contract-plan-rate';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    commissionMode: Schema.Attribute.Enumeration<['default', 'custom']>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    customCommission: Schema.Attribute.Decimal;
    gym_contract: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-contract.gym-contract'
    >;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract-plan-rate.gym-contract-plan-rate'
    > &
      Schema.Attribute.Private;
    membership_plan_price: Schema.Attribute.Relation<
      'manyToOne',
      'api::membership-plan-price.membership-plan-price'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiGymContractGymContract extends Struct.CollectionTypeSchema {
  collectionName: 'gym_contracts';
  info: {
    displayName: 'gym-contract';
    pluralName: 'gym-contracts';
    singularName: 'gym-contract';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    commission_transactions: Schema.Attribute.Relation<
      'oneToMany',
      'api::commission-transaction.commission-transaction'
    >;
    contractId: Schema.Attribute.String & Schema.Attribute.Unique;
    contractStatus: Schema.Attribute.Enumeration<
      ['draft', 'active', 'expired', 'cancelled']
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    endDate: Schema.Attribute.Date;
    gym_contract_plan_rates: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract-plan-rate.gym-contract-plan-rate'
    >;
    gym_memberships: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-membership.gym-membership'
    >;
    gym_promotions: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-promotion.gym-promotion'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract.gym-contract'
    > &
      Schema.Attribute.Private;
    membership_tier: Schema.Attribute.Relation<
      'manyToOne',
      'api::membership-tier.membership-tier'
    >;
    notes: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    startDate: Schema.Attribute.Date;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiGymEnquiryGymEnquiry extends Struct.CollectionTypeSchema {
  collectionName: 'gym_enquiries';
  info: {
    description: 'Form submissions from website and admin panel for customers and gym owners';
    displayName: 'Gym Enquiry';
    pluralName: 'gym-enquiries';
    singularName: 'gym-enquiry';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    activity_history: Schema.Attribute.JSON;
    amenities: Schema.Attribute.JSON;
    city: Schema.Attribute.String;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    clubName: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    createdByAdmin: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    distanceKm: Schema.Attribute.Decimal;
    email: Schema.Attribute.Email & Schema.Attribute.Required;
    enquiryStatus: Schema.Attribute.Enumeration<
      [
        'new',
        'contacted',
        'in_progress',
        'verified',
        'converted',
        'rejected',
        'closed',
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'new'>;
    firstName: Schema.Attribute.String;
    fullName: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
    gymAddress: Schema.Attribute.String;
    gymSource: Schema.Attribute.Enumeration<['partner', 'listing', 'direct']> &
      Schema.Attribute.DefaultTo<'partner'>;
    gymTypes: Schema.Attribute.JSON;
    lastName: Schema.Attribute.String;
    latitude: Schema.Attribute.Decimal & Schema.Attribute.Private;
    listingId: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-enquiry.gym-enquiry'
    > &
      Schema.Attribute.Private;
    locationMethod: Schema.Attribute.Enumeration<['gps', 'manual']> &
      Schema.Attribute.DefaultTo<'manual'>;
    longitude: Schema.Attribute.Decimal & Schema.Attribute.Private;
    monthlyFee: Schema.Attribute.String;
    notes: Schema.Attribute.Text;
    openingHours: Schema.Attribute.String;
    ownerRole: Schema.Attribute.String;
    phone: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 20;
      }>;
    photos: Schema.Attribute.Media<'images' | 'files', true>;
    pincode: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    read_by_admins: Schema.Attribute.JSON;
    requestId: Schema.Attribute.String;
    searchRadiusKm: Schema.Attribute.Integer;
    source: Schema.Attribute.String & Schema.Attribute.DefaultTo<'website'>;
    submissionSource: Schema.Attribute.Enumeration<
      ['website', 'admin', 'subadmin']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'website'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    userType: Schema.Attribute.Enumeration<['customer', 'gym_owner']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'customer'>;
  };
}

export interface ApiGymMembershipGymMembership
  extends Struct.CollectionTypeSchema {
  collectionName: 'gym_memberships';
  info: {
    displayName: 'gym_memberships';
    pluralName: 'gym-memberships';
    singularName: 'gym-membership';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    client_checkins: Schema.Attribute.Relation<
      'oneToMany',
      'api::client-checkin.client-checkin'
    >;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    commission_transactions: Schema.Attribute.Relation<
      'oneToMany',
      'api::commission-transaction.commission-transaction'
    >;
    commissionAmountSnapshot: Schema.Attribute.Decimal;
    commissionModeSnapshot: Schema.Attribute.Enumeration<
      ['default', 'custom', 'promotion']
    >;
    commissionRateSnapshot: Schema.Attribute.Decimal;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    customerPriceSnapshot: Schema.Attribute.Decimal;
    duration: Schema.Attribute.Enumeration<
      ['monthly', 'six_months', 'twelve_months']
    >;
    durationMonths: Schema.Attribute.Integer;
    endDate: Schema.Attribute.Date;
    fitfobCgstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    fitfobGstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    fitfobGstRateSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<18>;
    fitfobNetEarningsSnapshot: Schema.Attribute.Decimal;
    fitfobSgstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    gym_contract: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-contract.gym-contract'
    >;
    gym_promotion: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-promotion.gym-promotion'
    >;
    gymCgstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    gymGstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    gymGstNumberSnapshot: Schema.Attribute.String;
    gymGstRateSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    gymGstRegisteredSnapshot: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    gymPayoutBeforeGstSnapshot: Schema.Attribute.Decimal;
    gymPayoutSnapshot: Schema.Attribute.Decimal;
    gymSgstAmountSnapshot: Schema.Attribute.Decimal &
      Schema.Attribute.DefaultTo<0>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-membership.gym-membership'
    > &
      Schema.Attribute.Private;
    membership_invoices: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-invoice.membership-invoice'
    >;
    membership_plan_price: Schema.Attribute.Relation<
      'manyToOne',
      'api::membership-plan-price.membership-plan-price'
    >;
    membershipId: Schema.Attribute.String & Schema.Attribute.Unique;
    membershipStatus: Schema.Attribute.Enumeration<
      ['pending', 'active', 'expired', 'cancelled']
    >;
    paidAt: Schema.Attribute.DateTime;
    paymentIdempotencyKey: Schema.Attribute.String & Schema.Attribute.Unique;
    paymentProvider: Schema.Attribute.String;
    paymentReference: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.Unique;
    paymentStatus: Schema.Attribute.Enumeration<
      ['pending', 'paid', 'pay_at_gym', 'failed', 'refunded']
    >;
    promotionApplied: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    providerOrderId: Schema.Attribute.String & Schema.Attribute.Unique;
    providerPaymentId: Schema.Attribute.String;
    providerTransferId: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    startDate: Schema.Attribute.Date;
    transferError: Schema.Attribute.Text & Schema.Attribute.Private;
    transferStatus: Schema.Attribute.Enumeration<
      ['pending', 'processed', 'failed']
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiGymPromotionGymPromotion
  extends Struct.CollectionTypeSchema {
  collectionName: 'gym_promotions';
  info: {
    displayName: 'gym-promotion';
    pluralName: 'gym-promotions';
    singularName: 'gym-promotion';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    commission_transactions: Schema.Attribute.Relation<
      'oneToMany',
      'api::commission-transaction.commission-transaction'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    endDate: Schema.Attribute.Date;
    gym_contract: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-contract.gym-contract'
    >;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-promotion.gym-promotion'
    > &
      Schema.Attribute.Private;
    promotionType: Schema.Attribute.Enumeration<['zero_commission']> &
      Schema.Attribute.DefaultTo<'zero_commission'>;
    publishedAt: Schema.Attribute.DateTime;
    reservedUserCount: Schema.Attribute.Integer;
    startDate: Schema.Attribute.Date;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    usedUserCount: Schema.Attribute.Integer;
    userLimit: Schema.Attribute.Integer;
  };
}

export interface ApiGymTrialGymTrial extends Struct.CollectionTypeSchema {
  collectionName: 'gym_trials';
  info: {
    displayName: 'gym-trial';
    pluralName: 'gym-trials';
    singularName: 'gym-trial';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-trial.gym-trial'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    trialDate: Schema.Attribute.Date;
    trialstatus: Schema.Attribute.Enumeration<
      ['booked', 'completed', 'cancelled', 'no-show', 'rescheduled']
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiHoldidayHoldiday extends Struct.CollectionTypeSchema {
  collectionName: 'holdidays';
  info: {
    displayName: 'Holidays';
    pluralName: 'holidays';
    singularName: 'holdiday';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    closureType: Schema.Attribute.Enumeration<['full_day', 'partial_day']>;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    endDate: Schema.Attribute.Date;
    endtime: Schema.Attribute.Time;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::holdiday.holdiday'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    startDate: Schema.Attribute.Date;
    startTime: Schema.Attribute.Time;
    title: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiLocalMembershipPlanLocalMembershipPlan
  extends Struct.CollectionTypeSchema {
  collectionName: 'local_membership_plans';
  info: {
    displayName: 'local-membership-plan';
    pluralName: 'local-membership-plans';
    singularName: 'local-membership-plan';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    local_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-subscription.local-subscription'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-membership-plan.local-membership-plan'
    > &
      Schema.Attribute.Private;
    monthDuration: Schema.Attribute.Integer & Schema.Attribute.Required;
    planName: Schema.Attribute.String & Schema.Attribute.Required;
    price: Schema.Attribute.Decimal & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    validUpto: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'unlimited'>;
  };
}

export interface ApiLocalSubscriptionLocalSubscription
  extends Struct.CollectionTypeSchema {
  collectionName: 'local_subscriptions';
  info: {
    displayName: 'local-subscription';
    pluralName: 'local-subscriptions';
    singularName: 'local-subscription';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    amountDue: Schema.Attribute.Decimal;
    claimStatus: Schema.Attribute.Enumeration<
      ['unclaimed', 'claimed', 'not_applicable']
    > &
      Schema.Attribute.DefaultTo<'not_applicable'>;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    club_owner: Schema.Attribute.Relation<
      'manyToOne',
      'api::club-owner.club-owner'
    >;
    collectedPaymentMode: Schema.Attribute.Enumeration<
      ['cash', 'upi', 'card', 'online']
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    endDate: Schema.Attribute.Date;
    invitedEmail: Schema.Attribute.Email;
    invitedName: Schema.Attribute.String;
    invitedPhone: Schema.Attribute.String;
    inviteHash: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 16;
      }>;
    local_membership_plan: Schema.Attribute.Relation<
      'manyToOne',
      'api::local-membership-plan.local-membership-plan'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-subscription.local-subscription'
    > &
      Schema.Attribute.Private;
    membership_payment: Schema.Attribute.Relation<
      'oneToOne',
      'api::membership-payment.membership-payment'
    >;
    membership_plan_price: Schema.Attribute.Relation<
      'manyToOne',
      'api::membership-plan-price.membership-plan-price'
    >;
    membershipType: Schema.Attribute.Enumeration<['local', 'app']> &
      Schema.Attribute.DefaultTo<'app'>;
    paymentStatus: Schema.Attribute.Enumeration<
      [
        'pending_approval',
        'paid',
        'pay_at_gym',
        'failed',
        'rejected',
        'cancelled',
      ]
    > &
      Schema.Attribute.DefaultTo<'paid'>;
    paymentType: Schema.Attribute.Enumeration<
      ['online', 'pay_at_gym', 'offline_manual']
    > &
      Schema.Attribute.DefaultTo<'online'>;
    publishedAt: Schema.Attribute.DateTime;
    rejectionReason: Schema.Attribute.String;
    startDate: Schema.Attribute.DateTime;
    subscriptionStatus: Schema.Attribute.Enumeration<
      ['active', 'pending', 'expired', 'cancelled', 'rejected']
    > &
      Schema.Attribute.DefaultTo<'active'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiMembershipInvoiceMembershipInvoice
  extends Struct.CollectionTypeSchema {
  collectionName: 'membership_invoices';
  info: {
    displayName: 'Membership invoice and receipt';
    pluralName: 'membership-invoices';
    singularName: 'membership-invoice';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    amount: Schema.Attribute.Decimal & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    documentNumber: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    documentType: Schema.Attribute.Enumeration<
      ['gym_invoice', 'fitfob_receipt']
    > &
      Schema.Attribute.Required;
    fitfobCgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    fitfobCommission: Schema.Attribute.Decimal;
    fitfobGstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    fitfobGstRate: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<18>;
    fitfobNetEarnings: Schema.Attribute.Decimal;
    fitfobSgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gym_membership: Schema.Attribute.Relation<
      'manyToOne',
      'api::gym-membership.gym-membership'
    >;
    gymCgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstRate: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    gymGstRegistered: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    gymPayout: Schema.Attribute.Decimal;
    gymPayoutBeforeGst: Schema.Attribute.Decimal;
    gymSgstAmount: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    issuedAt: Schema.Attribute.DateTime & Schema.Attribute.Required;
    issuerAddress: Schema.Attribute.Text;
    issuerName: Schema.Attribute.String & Schema.Attribute.Required;
    issuerTaxId: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-invoice.membership-invoice'
    > &
      Schema.Attribute.Private;
    membershipIdSnapshot: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    recipientEmail: Schema.Attribute.Email;
    recipientName: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiMembershipPaymentMembershipPayment
  extends Struct.CollectionTypeSchema {
  collectionName: 'membership_payments';
  info: {
    displayName: 'membership-payments';
    pluralName: 'membership-payments';
    singularName: 'membership-payment';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    amount: Schema.Attribute.Decimal & Schema.Attribute.Required;
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    local_subscription: Schema.Attribute.Relation<
      'oneToOne',
      'api::local-subscription.local-subscription'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-payment.membership-payment'
    > &
      Schema.Attribute.Private;
    localPlanDocumentId: Schema.Attribute.String;
    outdoor_subscription: Schema.Attribute.Relation<
      'oneToOne',
      'api::outdoor-subscription.outdoor-subscription'
    >;
    outdoorPlanDocumentId: Schema.Attribute.String;
    paymentStatus: Schema.Attribute.Enumeration<['pending', 'paid', 'failed']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'pending'>;
    publishedAt: Schema.Attribute.DateTime;
    razorpayOrderId: Schema.Attribute.String & Schema.Attribute.Unique;
    razorpayPaymentId: Schema.Attribute.String;
    razorpayPaymentLinkId: Schema.Attribute.String & Schema.Attribute.Unique;
    subscriptionType: Schema.Attribute.Enumeration<
      ['local', 'outdoor', 'both']
    > &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiMembershipPlanPriceMembershipPlanPrice
  extends Struct.CollectionTypeSchema {
  collectionName: 'membership_plan_prices';
  info: {
    displayName: 'membership-plan-price';
    pluralName: 'membership-plan-prices';
    singularName: 'membership-plan-price';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    customerPrice: Schema.Attribute.Decimal;
    defaultCommission: Schema.Attribute.Decimal;
    duration: Schema.Attribute.Enumeration<
      ['monthly', 'six_months', 'twelve_months']
    >;
    durationMonths: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    gym_contract_plan_rates: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract-plan-rate.gym-contract-plan-rate'
    >;
    gym_memberships: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-membership.gym-membership'
    >;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    local_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::local-subscription.local-subscription'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-plan-price.membership-plan-price'
    > &
      Schema.Attribute.Private;
    membership_tier: Schema.Attribute.Relation<
      'manyToOne',
      'api::membership-tier.membership-tier'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiMembershipTierMembershipTier
  extends Struct.CollectionTypeSchema {
  collectionName: 'membership_tiers';
  info: {
    displayName: 'membership-tier';
    pluralName: 'membership-tiers';
    singularName: 'membership-tier';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    gym_contracts: Schema.Attribute.Relation<
      'oneToMany',
      'api::gym-contract.gym-contract'
    >;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-tier.membership-tier'
    > &
      Schema.Attribute.Private;
    membership_plan_prices: Schema.Attribute.Relation<
      'oneToMany',
      'api::membership-plan-price.membership-plan-price'
    >;
    name: Schema.Attribute.Enumeration<['basic', 'premium', 'luxury']>;
    publishedAt: Schema.Attribute.DateTime;
    slug: Schema.Attribute.UID & Schema.Attribute.Required;
    sortOrder: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiNotificationNotification
  extends Struct.CollectionTypeSchema {
  collectionName: 'notifications';
  info: {
    displayName: 'Notifications';
    pluralName: 'notifications';
    singularName: 'notification';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::notification.notification'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    title: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users_permissions_user: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
  };
}

export interface ApiOtpRequestOtpRequest extends Struct.CollectionTypeSchema {
  collectionName: 'otp_requests';
  info: {
    displayName: 'otp-request';
    pluralName: 'otp-requests';
    singularName: 'otp-request';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    attempts: Schema.Attribute.Integer;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    expires_at: Schema.Attribute.DateTime;
    identifier: Schema.Attribute.String;
    last_sent_at: Schema.Attribute.DateTime;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::otp-request.otp-request'
    > &
      Schema.Attribute.Private;
    otp_hash: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    purpose: Schema.Attribute.Enumeration<
      [
        'register',
        'login',
        'reset_password',
        'club_owner_verification',
        'client_verification',
      ]
    >;
    signupToken: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    verified: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface ApiOutdoorMembershipPlanOutdoorMembershipPlan
  extends Struct.CollectionTypeSchema {
  collectionName: 'outdoor_membership_plans';
  info: {
    displayName: 'outdoor-membership-plan';
    pluralName: 'outdoor-membership-plans';
    singularName: 'outdoor-membership-plan';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    isActive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::outdoor-membership-plan.outdoor-membership-plan'
    > &
      Schema.Attribute.Private;
    outdoor_subscriptions: Schema.Attribute.Relation<
      'oneToMany',
      'api::outdoor-subscription.outdoor-subscription'
    >;
    planName: Schema.Attribute.String;
    price: Schema.Attribute.Decimal;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    validUpto: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'unlimited'>;
    visitAllowed: Schema.Attribute.Integer;
  };
}

export interface ApiOutdoorSubscriptionOutdoorSubscription
  extends Struct.CollectionTypeSchema {
  collectionName: 'outdoor_subscriptions';
  info: {
    displayName: 'outdoor-subscription';
    pluralName: 'outdoor-subscriptions';
    singularName: 'outdoor-subscription';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    client_detail: Schema.Attribute.Relation<
      'manyToOne',
      'api::client-detail.client-detail'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::outdoor-subscription.outdoor-subscription'
    > &
      Schema.Attribute.Private;
    membership_payment: Schema.Attribute.Relation<
      'oneToOne',
      'api::membership-payment.membership-payment'
    >;
    membershipType: Schema.Attribute.Enumeration<['local', 'app']> &
      Schema.Attribute.DefaultTo<'app'>;
    outdoor_membership_plan: Schema.Attribute.Relation<
      'manyToOne',
      'api::outdoor-membership-plan.outdoor-membership-plan'
    >;
    publishedAt: Schema.Attribute.DateTime;
    remainingVisits: Schema.Attribute.Integer;
    subscriptionStatus: Schema.Attribute.Enumeration<
      ['active', 'cancelled', 'expired']
    > &
      Schema.Attribute.DefaultTo<'active'>;
    totalVisitsAllowed: Schema.Attribute.Integer;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    usedVisits: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
  };
}

export interface ApiPayoutSettlementPayoutSettlement
  extends Struct.CollectionTypeSchema {
  collectionName: 'payout_settlements';
  info: {
    displayName: 'Payout settlement allocation';
    pluralName: 'payout-settlements';
    singularName: 'payout-settlement';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    amount: Schema.Attribute.Decimal & Schema.Attribute.Required;
    commission_transaction: Schema.Attribute.Relation<
      'manyToOne',
      'api::commission-transaction.commission-transaction'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currency: Schema.Attribute.String & Schema.Attribute.DefaultTo<'INR'>;
    idempotencyKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::payout-settlement.payout-settlement'
    > &
      Schema.Attribute.Private;
    notes: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    recordedByUserId: Schema.Attribute.Integer & Schema.Attribute.Required;
    settledAt: Schema.Attribute.DateTime & Schema.Attribute.Required;
    settlementReference: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiPendingClientDetailPendingClientDetail
  extends Struct.CollectionTypeSchema {
  collectionName: 'pending_client_details';
  info: {
    displayName: 'Pending-Client-Detail';
    pluralName: 'pending-client-details';
    singularName: 'pending-client-detail';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currentStep: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<1>;
    date_of_birth: Schema.Attribute.Date;
    documentType: Schema.Attribute.Enumeration<
      ['aadhaar', 'passport', 'driving-license', 'pan', 'voter-id', 'unknown']
    >;
    documentVerified: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    email: Schema.Attribute.Email;
    gender: Schema.Attribute.String;
    governmentId: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios'
    >;
    height: Schema.Attribute.String;
    isEmailVerified: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    isPhoneVerified: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    latitude: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::pending-client-detail.pending-client-detail'
    > &
      Schema.Attribute.Private;
    longitude: Schema.Attribute.String;
    name: Schema.Attribute.String;
    phoneNumber: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    selfieUpload: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios'
    >;
    status: Schema.Attribute.Enumeration<['draft', 'completed']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'draft'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    weight: Schema.Attribute.String;
  };
}

export interface ApiPendingClubOwnerPendingClubOwner
  extends Struct.CollectionTypeSchema {
  collectionName: 'pending_club_owners';
  info: {
    displayName: 'Pending-Club-Owner';
    pluralName: 'pending-club-owners';
    singularName: 'pending-club-owner';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    city: Schema.Attribute.String;
    club_facilities: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-facility.club-facility'
    >;
    club_owner_documents: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-owner-document.club-owner-document'
    >;
    club_photos: Schema.Attribute.Relation<
      'oneToMany',
      'api::club-photo.club-photo'
    >;
    club_services: Schema.Attribute.Relation<
      'manyToMany',
      'api::club-service.club-service'
    >;
    clubAddress: Schema.Attribute.String;
    clubCategory: Schema.Attribute.Enumeration<['Basic', 'Premium', 'Luxury']>;
    clubName: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    currentStep: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<1>;
    email: Schema.Attribute.Email;
    facilities: Schema.Attribute.JSON;
    gstNumber: Schema.Attribute.String;
    isEmailVerified: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    isPhoneVerified: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    itemReviews: Schema.Attribute.JSON;
    latitude: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::pending-club-owner.pending-club-owner'
    > &
      Schema.Attribute.Private;
    logo: Schema.Attribute.Media<'images'>;
    longitude: Schema.Attribute.String;
    ownerName: Schema.Attribute.String;
    phoneNumber: Schema.Attribute.String;
    pincode: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    reviewStatus: Schema.Attribute.Enumeration<
      ['pending_review', 'needs_correction', 'verified']
    > &
      Schema.Attribute.DefaultTo<'pending_review'>;
    services: Schema.Attribute.JSON;
    state: Schema.Attribute.String;
    status: Schema.Attribute.Enumeration<['draft', 'completed']> &
      Schema.Attribute.DefaultTo<'draft'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    weekdayScheduling: Schema.Attribute.JSON;
  };
}

export interface ApiPendingSignupPendingSignup
  extends Struct.CollectionTypeSchema {
  collectionName: 'pending_signups';
  info: {
    displayName: 'Pending-Signup';
    pluralName: 'pending-signups';
    singularName: 'pending-signup';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    expiresAt: Schema.Attribute.BigInteger;
    identifier: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::pending-signup.pending-signup'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    signupData: Schema.Attribute.JSON;
    signupToken: Schema.Attribute.String & Schema.Attribute.Unique;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiResetPasswordSessionResetPasswordSession
  extends Struct.CollectionTypeSchema {
  collectionName: 'reset_password_sessions';
  info: {
    displayName: 'reset-password-session';
    pluralName: 'reset-password-sessions';
    singularName: 'reset-password-session';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    expiresAt: Schema.Attribute.DateTime;
    identifier: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::reset-password-session.reset-password-session'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    used: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface PluginContentReleasesRelease
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_releases';
  info: {
    displayName: 'Release';
    pluralName: 'releases';
    singularName: 'release';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    actions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    failureReason: Schema.Attribute.Enumeration<
      ['missed_schedule', 'failed_before_upgrade']
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    releaseCondition: Schema.Attribute.Enumeration<
      ['all_or_nothing', 'allow_partial']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'all_or_nothing'>;
    releasedAt: Schema.Attribute.DateTime;
    scheduledAt: Schema.Attribute.DateTime;
    status: Schema.Attribute.Enumeration<
      ['ready', 'blocked', 'failed', 'done', 'partial', 'empty']
    > &
      Schema.Attribute.Required;
    timezone: Schema.Attribute.String;
    totalPublishedEntries: Schema.Attribute.Integer;
    totalSkippedEntries: Schema.Attribute.Integer;
    totalUnpublishedEntries: Schema.Attribute.Integer;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginContentReleasesReleaseAction
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_release_actions';
  info: {
    displayName: 'Release Action';
    pluralName: 'release-actions';
    singularName: 'release-action';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentType: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    entryDocumentId: Schema.Attribute.String;
    isEntryValid: Schema.Attribute.Boolean;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    > &
      Schema.Attribute.Private;
    outcome: Schema.Attribute.Enumeration<
      [
        'published',
        'unpublished',
        'skipped_invalid',
        'skipped_not_approved',
        'skipped_error',
        'skipped_held',
        'skipped_missed',
      ]
    >;
    publishedAt: Schema.Attribute.DateTime;
    reason: Schema.Attribute.JSON;
    release: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::content-releases.release'
    >;
    type: Schema.Attribute.Enumeration<['publish', 'unpublish']> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginI18NLocale extends Struct.CollectionTypeSchema {
  collectionName: 'i18n_locale';
  info: {
    collectionName: 'locales';
    description: '';
    displayName: 'Locale';
    pluralName: 'locales';
    singularName: 'locale';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String & Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::i18n.locale'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.SetMinMax<
        {
          max: 50;
          min: 1;
        },
        number
      >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflow
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows';
  info: {
    description: '';
    displayName: 'Workflow';
    name: 'Workflow';
    pluralName: 'workflows';
    singularName: 'workflow';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentTypes: Schema.Attribute.JSON &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'[]'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    stageRequiredToPublish: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::review-workflows.workflow-stage'
    >;
    stages: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflowStage
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows_stages';
  info: {
    description: '';
    displayName: 'Stages';
    name: 'Workflow Stage';
    pluralName: 'workflow-stages';
    singularName: 'workflow-stage';
  };
  options: {
    draftAndPublish: false;
    version: '1.1.0';
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    color: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#4945FF'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String;
    permissions: Schema.Attribute.Relation<'manyToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    workflow: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::review-workflows.workflow'
    >;
  };
}

export interface PluginUploadFile extends Struct.CollectionTypeSchema {
  collectionName: 'files';
  info: {
    description: '';
    displayName: 'File';
    pluralName: 'files';
    singularName: 'file';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    alternativeText: Schema.Attribute.Text;
    caption: Schema.Attribute.Text;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    ext: Schema.Attribute.String;
    focalPoint: Schema.Attribute.JSON;
    folder: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'> &
      Schema.Attribute.Private;
    folderPath: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    formats: Schema.Attribute.JSON;
    hash: Schema.Attribute.String & Schema.Attribute.Required;
    height: Schema.Attribute.Integer;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.file'
    > &
      Schema.Attribute.Private;
    mime: Schema.Attribute.String & Schema.Attribute.Required;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    previewUrl: Schema.Attribute.Text;
    provider: Schema.Attribute.String & Schema.Attribute.Required;
    provider_metadata: Schema.Attribute.JSON;
    publishedAt: Schema.Attribute.DateTime;
    related: Schema.Attribute.Relation<'morphToMany'>;
    size: Schema.Attribute.Decimal & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url: Schema.Attribute.Text & Schema.Attribute.Required;
    width: Schema.Attribute.Integer;
  };
}

export interface PluginUploadFolder extends Struct.CollectionTypeSchema {
  collectionName: 'upload_folders';
  info: {
    displayName: 'Folder';
    pluralName: 'folders';
    singularName: 'folder';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    children: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.folder'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    files: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.file'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.folder'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    parent: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'>;
    path: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    pathId: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsRole
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.role'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.String & Schema.Attribute.Unique;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    >;
  };
}

export interface PluginUsersPermissionsUser
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'user';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::activity-log.activity-log'
    >;
    admin_activity_logs: Schema.Attribute.Relation<
      'oneToMany',
      'api::admin-activity-log.admin-activity-log'
    >;
    approved_by: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    blocked: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    client_detail: Schema.Attribute.Relation<
      'oneToOne',
      'api::client-detail.client-detail'
    >;
    club_owner: Schema.Attribute.Relation<
      'oneToOne',
      'api::club-owner.club-owner'
    >;
    cognitoSub: Schema.Attribute.String;
    confirmationToken: Schema.Attribute.String & Schema.Attribute.Private;
    confirmed: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    device_tokens: Schema.Attribute.Relation<
      'oneToMany',
      'api::device-token.device-token'
    >;
    email: Schema.Attribute.Email &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    fullName: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    > &
      Schema.Attribute.Private;
    mfa_failed_attempts: Schema.Attribute.Integer &
      Schema.Attribute.DefaultTo<0>;
    mfa_identifier: Schema.Attribute.String;
    mfa_secret: Schema.Attribute.String;
    mfa_temp_secret: Schema.Attribute.String;
    mfa_temp_token: Schema.Attribute.String;
    notifications: Schema.Attribute.Relation<
      'oneToMany',
      'api::notification.notification'
    >;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    pending_club_owner: Schema.Attribute.Relation<
      'oneToOne',
      'api::pending-club-owner.pending-club-owner'
    >;
    phoneNumber: Schema.Attribute.String;
    provider: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    rejected_by: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::users-permissions.user'
    >;
    rejection_reason: Schema.Attribute.String;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
    verification_status: Schema.Attribute.Enumeration<
      ['pending', 'rejected', 'approved', 'in-review', 'needs_correction']
    >;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ContentTypeSchemas {
      'admin::api-token': AdminApiToken;
      'admin::api-token-permission': AdminApiTokenPermission;
      'admin::audit-log': AdminAuditLog;
      'admin::permission': AdminPermission;
      'admin::role': AdminRole;
      'admin::session': AdminSession;
      'admin::transfer-token': AdminTransferToken;
      'admin::transfer-token-permission': AdminTransferTokenPermission;
      'admin::user': AdminUser;
      'api::activity-log.activity-log': ApiActivityLogActivityLog;
      'api::admin-activity-log.admin-activity-log': ApiAdminActivityLogAdminActivityLog;
      'api::client-activity-log.client-activity-log': ApiClientActivityLogClientActivityLog;
      'api::client-checkin.client-checkin': ApiClientCheckinClientCheckin;
      'api::client-detail.client-detail': ApiClientDetailClientDetail;
      'api::club-facility.club-facility': ApiClubFacilityClubFacility;
      'api::club-owner-activity-log.club-owner-activity-log': ApiClubOwnerActivityLogClubOwnerActivityLog;
      'api::club-owner-document.club-owner-document': ApiClubOwnerDocumentClubOwnerDocument;
      'api::club-owner.club-owner': ApiClubOwnerClubOwner;
      'api::club-photo.club-photo': ApiClubPhotoClubPhoto;
      'api::club-service.club-service': ApiClubServiceClubService;
      'api::commission-transaction.commission-transaction': ApiCommissionTransactionCommissionTransaction;
      'api::device-token.device-token': ApiDeviceTokenDeviceToken;
      'api::gemini-api-key.gemini-api-key': ApiGeminiApiKeyGeminiApiKey;
      'api::gym-contract-plan-rate.gym-contract-plan-rate': ApiGymContractPlanRateGymContractPlanRate;
      'api::gym-contract.gym-contract': ApiGymContractGymContract;
      'api::gym-enquiry.gym-enquiry': ApiGymEnquiryGymEnquiry;
      'api::gym-membership.gym-membership': ApiGymMembershipGymMembership;
      'api::gym-promotion.gym-promotion': ApiGymPromotionGymPromotion;
      'api::gym-trial.gym-trial': ApiGymTrialGymTrial;
      'api::holdiday.holdiday': ApiHoldidayHoldiday;
      'api::local-membership-plan.local-membership-plan': ApiLocalMembershipPlanLocalMembershipPlan;
      'api::local-subscription.local-subscription': ApiLocalSubscriptionLocalSubscription;
      'api::membership-invoice.membership-invoice': ApiMembershipInvoiceMembershipInvoice;
      'api::membership-payment.membership-payment': ApiMembershipPaymentMembershipPayment;
      'api::membership-plan-price.membership-plan-price': ApiMembershipPlanPriceMembershipPlanPrice;
      'api::membership-tier.membership-tier': ApiMembershipTierMembershipTier;
      'api::notification.notification': ApiNotificationNotification;
      'api::otp-request.otp-request': ApiOtpRequestOtpRequest;
      'api::outdoor-membership-plan.outdoor-membership-plan': ApiOutdoorMembershipPlanOutdoorMembershipPlan;
      'api::outdoor-subscription.outdoor-subscription': ApiOutdoorSubscriptionOutdoorSubscription;
      'api::payout-settlement.payout-settlement': ApiPayoutSettlementPayoutSettlement;
      'api::pending-client-detail.pending-client-detail': ApiPendingClientDetailPendingClientDetail;
      'api::pending-club-owner.pending-club-owner': ApiPendingClubOwnerPendingClubOwner;
      'api::pending-signup.pending-signup': ApiPendingSignupPendingSignup;
      'api::reset-password-session.reset-password-session': ApiResetPasswordSessionResetPasswordSession;
      'plugin::content-releases.release': PluginContentReleasesRelease;
      'plugin::content-releases.release-action': PluginContentReleasesReleaseAction;
      'plugin::i18n.locale': PluginI18NLocale;
      'plugin::review-workflows.workflow': PluginReviewWorkflowsWorkflow;
      'plugin::review-workflows.workflow-stage': PluginReviewWorkflowsWorkflowStage;
      'plugin::upload.file': PluginUploadFile;
      'plugin::upload.folder': PluginUploadFolder;
      'plugin::users-permissions.permission': PluginUsersPermissionsPermission;
      'plugin::users-permissions.role': PluginUsersPermissionsRole;
      'plugin::users-permissions.user': PluginUsersPermissionsUser;
    }
  }
}
