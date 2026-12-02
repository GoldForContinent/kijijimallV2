import { NextResponse } from "next/server";
import type { AdminUser } from "@/lib/adminApi";
import {
  handleBannerAdd,
  handleBannerDelete,
  handleBannerToggle,
  handleSaveSettings,
  handleSectionMove,
  handleSectionToggle,
} from "./content";
import {
  handleDealFeature,
  handleRejectHouse,
  handleStoreDealWeight,
  handleRejectStore,
  handleResetHouse,
  handleResetStore,
  handleStorePrepMinutes,
  handleStoreToggleOpen,
  handleTypeAdd,
  handleTypeToggle,
  handleTypeUpdate,
  handleVerifyHouse,
  handleVerifyStore,
  handleViewingStatus,
  handleZoneAdd,
} from "./catalog";
import {
  handleStoreMonetization,
  handleStorePayoutMark,
  handleVendorFeeAdjust,
  handleVendorFeeLedger,
  handleVendorFeePayment,
} from "./fees";
import {
  handleAgreementVersion,
  handleConsultStatus,
  handleListingDelete,
  handleListingToggle,
  handleProductReviewModerate,
  handleRecomputeRatings,
  handleReviewModerate,
} from "./moderation";
import {
  handleListingBoost,
  handleMarketplaceCategoryAdd,
  handleMarketplaceCategoryToggle,
  handleMarketplaceCategoryUpdate,
} from "./marketplace";
import {
  handleOrderAssignRider,
  handleOrderOverrideOtp,
  handleOrderStatus,
  handleRiderAdd,
  handleRiderCreateAccount,
  handleRiderSettleCod,
  handleRiderToggle,
} from "./orders";
import {
  handleUserAnonymise,
  handleUserBulk,
  handleUserDelete,
  handleUserEdit,
  handleUserPasswordReset,
  handleUserRole,
  handleUserStatus,
  handleUserVerify,
} from "./users";

export type AdminMutationHandler = (admin: AdminUser, body: Record<string, unknown>) => Promise<NextResponse>;

const handlers: Record<string, AdminMutationHandler> = {
  saveSettings: handleSaveSettings,
  bannerAdd: handleBannerAdd,
  bannerToggle: handleBannerToggle,
  bannerDelete: handleBannerDelete,
  sectionToggle: handleSectionToggle,
  sectionMove: handleSectionMove,

  userStatus: handleUserStatus,
  userEdit: handleUserEdit,
  userRole: handleUserRole,
  userVerify: handleUserVerify,
  userPasswordReset: handleUserPasswordReset,
  userAnonymise: handleUserAnonymise,
  userDelete: handleUserDelete,
  userBulk: handleUserBulk,

  reviewModerate: handleReviewModerate,
  productReviewModerate: handleProductReviewModerate,
  recomputeRatings: (admin) => handleRecomputeRatings(admin),
  agreementVersion: handleAgreementVersion,
  consultStatus: handleConsultStatus,
  listingToggle: handleListingToggle,
  listingDelete: handleListingDelete,
  listingBoost: handleListingBoost,
  marketplaceCategoryAdd: handleMarketplaceCategoryAdd,
  marketplaceCategoryUpdate: handleMarketplaceCategoryUpdate,
  marketplaceCategoryToggle: handleMarketplaceCategoryToggle,

  verifyStore: handleVerifyStore,
  rejectStore: handleRejectStore,
  resetStore: handleResetStore,
  verifyHouse: handleVerifyHouse,
  rejectHouse: handleRejectHouse,
  resetHouse: handleResetHouse,
  viewingStatus: handleViewingStatus,
  storeToggleOpen: handleStoreToggleOpen,
  storePrepMinutes: handleStorePrepMinutes,
  storeDealWeight: handleStoreDealWeight,
  dealFeature: handleDealFeature,
  typeAdd: handleTypeAdd,
  typeUpdate: handleTypeUpdate,
  typeToggle: handleTypeToggle,
  zoneAdd: handleZoneAdd,

  orderStatus: handleOrderStatus,
  orderOverrideOtp: handleOrderOverrideOtp,
  orderAssignRider: handleOrderAssignRider,
  riderAdd: handleRiderAdd,
  riderToggle: handleRiderToggle,
  riderCreateAccount: handleRiderCreateAccount,
  riderSettleCod: handleRiderSettleCod,

  storePayoutMark: handleStorePayoutMark,
  vendorFeePayment: handleVendorFeePayment,
  vendorFeeAdjust: handleVendorFeeAdjust,
  vendorFeeLedger: handleVendorFeeLedger,
  storeMonetization: handleStoreMonetization,
};

export async function dispatchAdminMutation(
  admin: AdminUser,
  action: string,
  body: Record<string, unknown>
): Promise<NextResponse | null> {
  const handler = handlers[action];
  if (!handler) return null;
  return handler(admin, body);
}
