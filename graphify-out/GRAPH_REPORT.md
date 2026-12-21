# Graph Report - SonTra_ReLoop  (2026-12-03)

## Corpus Check
- Large corpus: 644 files · ~389,709 words. Semantic extraction will be expensive (many Claude tokens). Consider running on a subfolder.

## Summary
- 3112 nodes · 8666 edges · 192 communities (96 shown, 96 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 676 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Trip Field Operations
- Orders & Tour Routes
- User & Staff Models
- Public Navbar & Footer
- Admin SaaS & Incidents UI
- Chatbot Admin Security
- Route Map Picker & Charts
- Chatbot Health Profile
- OAuth & Incident Views
- Booking Voucher Validation
- Core UI Primitives
- Chatbot Session History
- Eco Context & Chat FAB
- Customer Dashboard Page
- Flash Sale & Notification Models
- Admin Mission Service
- Agent Prompt & Health Tests
- Django App Configurations
- Notifications & SSE Broadcasts
- Staff & Vendor Routing
- Route Preview & PayOS Modal
- Agent Pipeline Response Tests
- User Auth Serializers
- Challenge & Checkpoint Models
- PayOS Payment Service
- Agent Runtime & Health Policy
- Community Feed & Incident Modal
- Flash Sale & VNPay Tests
- PayPal Checkout Tests
- Web Frontend Dependencies
- Agent Tool Registry Tests
- Flash Sale Pricing & Booking
- DeepSeek Provider & Errors
- Chatbot Analytics & PII
- Admin Profile & Notifications
- Community Posts & Security
- User Profile & Avatar Service
- Vendor Tour Upload & Guides
- Vendor Sidebar & Profile Modal
- PayPal HTTP Client
- Vendor Guide Serializers
- PayPal & Payout Views
- Community Impact & URLs
- User Voucher Redemption
- Voucher Eligibility Serializers
- Admin Review Frontend Tests
- Eco Certificate Service
- JWT Token Service & Tests
- Tiered Flash Sale Pricing
- Vendor Trip Chat & Bookings
- Published Tour Agent Adapter
- VNPay Payment Service
- Admin Customer Review Service
- Community Post Serializers
- Walking Route Caching Service
- Registration & Profile Validation
- Vendor Business Logic Service
- Flash Sale API Views
- Vendor Application Onboarding
- Three-Party Trip Chat Service
- Flash Sale Campaign Service
- Auth Service & OAuth Login
- Review Moderation Helpers
- Web Image Optimization Script
- Web SEO Prerender Script
- Tour Pricing Pipeline
- Customer Bookings & Reviews
- Tour List & Review Serializers
- Son Tra Trail Photography
- Vendor Flash Sale Tests
- Tour & Guide Review Form
- Admin Tour Review Tests
- Flash Sale Session Serializers
- Winback Voucher Command
- Admin Voucher Views
- Conservation Fund & Refunds
- Tour Review Submission Service
- Vendor Registration & Logo
- React App & Error Boundary
- Google OAuth Security
- Multi-Gateway Refund Service
- Vendor Departure Calendar
- Vendor Tour Draft Tests
- Flash Sale Item Serializers
- Reward Redemption & Donations
- Tour Approval Review Tests
- Vendor Company Profile API
- Vendor Access Control Tests
- Learning Analytics Tour Image
- User Trip Chat Page
- IDOR & Community Incidents
- Agent Tour Search Tests
- Tour Detail & Checkpoint Serializers
- Web Entry HTML & Metadata
- RBAC Permission Tests
- Haversine Route & Schedules
- Facebook OAuth Security
- Admin Post Moderation Tests
- Campaign Detail Serializers
- Voucher Eligibility Tests
- Backend Python Dependencies
- CMS & Chat History Models
- Community Cleanup Events
- Flash Sale SSE Stream
- Points Ledger API
- Vendor Tour Delete & Detail
- Mobile Guide Review Tests
- Vendor Tour CRUD Tests
- Admin Vendor Applications
- Active Rewards List API
- Web Build & Test Scripts
- Vendor Data Context & Formatters
- Review Reporting & Parsing
- Client Flash Sale Pricing
- Eco-Fintech Hero Artwork
- Figma Auth UI Icons
- Agent Chat Rate Throttle
- Eco-Hero Leaderboard API
- Supabase & Backend JWT Auth
- Tour Avatar Frame Media
- Son Tra Brand Logo Assets
- Web Realtime Event Bus
- Welcome Voucher Campaign Tests
- Urban Traffic Tour Photo
- Vendor Logo Sample Images
- Son Tra ReLoop Brand Emblem
- Dummy Auth Test View
- Challenge Status Enum Migration
- GPS Distance Challenge View
- PayPal Gateway Migration
- Schedule Chat RLS Migration
- Pine Forest Hiker Photo
- Missing Landing Badge SVG

## God Nodes (most connected - your core abstractions)
1. `react` - 114 edges
2. `TourService` - 96 edges
3. `Users` - 86 edges
4. `lucide-react` - 75 edges
5. `AgentPipelineError` - 61 edges
6. `react-router-dom` - 61 edges
7. `CommunityService` - 58 edges
8. `extractErrorMessage()` - 57 edges
9. `ToolContext` - 56 edges
10. `VendorService` - 52 edges

## Surprising Connections (you probably didn't know these)
- `social()` --indirect_call--> `SocialAuthButtons()`  [INFERRED]
  web/tests/auth-render.test.mjs → web/src/features/auth/components/SocialAuthButtons.jsx
- `Notifications` --uses--> `Users`  [INFERRED]
  backend/apps/accounts/models/notification_models.py → backend/apps/accounts/models/user_models.py
- `CommunityService` --uses--> `Notifications`  [INFERRED]
  backend/apps/cms_chatbot/services/community_service.py → backend/apps/accounts/models/notification_models.py
- `FlashSaleService` --uses--> `Notifications`  [INFERRED]
  backend/apps/flash_sales/services/flash_sale_service.py → backend/apps/accounts/models/notification_models.py
- `VoucherCampaignService` --uses--> `Notifications`  [INFERRED]
  backend/apps/gamification/services/voucher_campaign_service.py → backend/apps/accounts/models/notification_models.py

## Import Cycles
- None detected.

## Communities (192 total, 96 thin omitted)

### Community 0 - "Trip Field Operations"
Cohesion: 0.04
Nodes (36): Command, TripFieldEvent, Meta, ScheduleChatMessage, Meta, CancellationPolicy, Meta, Checkpoints (+28 more)

### Community 1 - "Orders & Tour Routes"
Cohesion: 0.06
Nodes (36): Routes, Meta, TourParticipantUpdateSerializer, Meta, RouteSerializer, Meta, TourBookingScheduleItemSerializer, TourCreateSerializer (+28 more)

### Community 2 - "User & Staff Models"
Cohesion: 0.06
Nodes (30): Staffs, Meta, Users, Meta, StaffCreateSerializer, StaffListSerializer, Meta, StaffService (+22 more)

### Community 3 - "Public Navbar & Footer"
Cohesion: 0.09
Nodes (55): react-router-dom, OptimizedImage(), LogoIcon(), PublicNavbar(), footerGroups, SiteFooter(), Brand(), customerNavItems (+47 more)

### Community 4 - "Admin SaaS & Incidents UI"
Cohesion: 0.06
Nodes (55): PageHeader(), SaasSelect(), AdminContentPage(), VALID_TABS, AdminIncidentsPage(), STAFF_OPTIONS, STATUS_OPTIONS, TYPE_FILTER_OPTIONS (+47 more)

### Community 5 - "Chatbot Admin Security"
Cohesion: 0.07
Nodes (22): authorize_spec(), create_approval(), has_permission(), is_admin_user(), _payload(), _permissions(), require_approval(), approve() (+14 more)

### Community 6 - "Route Map Picker & Charts"
Cohesion: 0.07
Nodes (46): recharts, recharts@^3.10.1, createNumberIcon(), FitBoundsToPoints(), GOOGLE_MAP_LAYERS, haversineDistance(), MapClickHandler(), MapResizer() (+38 more)

### Community 7 - "Chatbot Health Profile"
Cohesion: 0.08
Nodes (13): _health_profile_for(), _age_based_difficulty(), _bmi_ceiling(), build_profile_prompt(), HealthProfile, _levels_up_to(), recommend_difficulty(), _build_health_context_prompt() (+5 more)

### Community 8 - "OAuth & Incident Views"
Cohesion: 0.08
Nodes (15): AdminIncidentListView, AdminIncidentUpdateView, _matches_incident_type(), PointsLedger, Meta, RewardService, VoucherCampaignService, ConservationDonationPersistenceTests (+7 more)

### Community 9 - "Booking Voucher Validation"
Cohesion: 0.07
Nodes (24): issue_event_voucher(), _lock_unused_user_voucher(), resolve_and_validate_booking_vouchers(), _validate_single_voucher(), AllowedRoutes, Meta, PricingConfig, Meta (+16 more)

### Community 10 - "Core UI Primitives"
Cohesion: 0.11
Nodes (24): react, Button(), Input, authService, ConfiguredGoogleButton(), GoogleButton(), SocialAuthButtons(), AuthPage() (+16 more)

### Community 11 - "Chatbot Session History"
Cohesion: 0.08
Nodes (15): _make_forged_jwt(), load_chat_history(), load_chat_sessions(), save_chat_turn(), parse_and_validate_response(), validate_and_normalize_chart(), validate_and_normalize_part(), AgentChatRequestSerializer (+7 more)

### Community 12 - "Eco Context & Chat FAB"
Cohesion: 0.09
Nodes (30): lucide-react, UserEcoContext, useUserEco(), CertificateModal(), MyIncidentReportsModal(), MyTrekkingBookingsModal(), PRESET_AVATARS, ProfileEditModal() (+22 more)

### Community 13 - "Customer Dashboard Page"
Cohesion: 0.09
Nodes (40): react-dom, react-dom@^18.2.0, DashboardFigmaPage(), formatCountdown(), formatMoney(), getBookingStatusLabel(), getDifficultyLabel(), getTourTypeMeta() (+32 more)

### Community 14 - "Flash Sale & Notification Models"
Cohesion: 0.15
Nodes (13): CampaignItems, Meta, Campaigns, Meta, CampaignSessions, Meta, Products, Meta (+5 more)

### Community 15 - "Admin Mission Service"
Cohesion: 0.06
Nodes (11): AdminMissionService, _parse_optional_datetime(), AdminMissionManagementTests, MissionCompletionTests, AdminMissionDetailView, AdminMissionListCreateView, _is_bql(), MissionReviewQueueView (+3 more)

### Community 16 - "Agent Prompt & Health Tests"
Cohesion: 0.11
Nodes (9): AgentPromptTests, AiFilterToolTests, HealthToolTests, QueueProvider, write_context(), _log_health_recommendation(), _optional_health_query(), search_tours_by_ai_filter() (+1 more)

### Community 17 - "Django App Configurations"
Cohesion: 0.04
Nodes (11): AccountsConfig, ChallengingConfig, CmsChatbotConfig, FlashSalesConfig, GamificationConfig, OrdersConfig, PaymentsConfig, ToursConfig (+3 more)

### Community 18 - "Notifications & SSE Broadcasts"
Cohesion: 0.10
Nodes (21): Notifications, Meta, publish_flash_sale_event(), OrderItems, Meta, Orders, Meta, OrderVendors (+13 more)

### Community 19 - "Staff & Vendor Routing"
Cohesion: 0.09
Nodes (39): AdminContentPage, AdminDashboardPage, AdminLoginPage, AdminPayoutsPage, AdminReportsPage, AdminReviewsPage, AdminVouchersPage, AppRoutes() (+31 more)

### Community 20 - "Route Preview & PayOS Modal"
Cohesion: 0.08
Nodes (29): createNumberIcon(), FitBounds(), GOOGLE_MAP_LAYERS, MapResizer(), RouteMapPreview(), PayOSPaymentModal(), DashboardPage(), TrekkingPage() (+21 more)

### Community 21 - "Agent Pipeline Response Tests"
Cohesion: 0.10
Nodes (10): ModelTurn, ToolCall, MockQueueProvider, ViewResponsePartsTests, AgentLoopTests, ChatEndpointTests, QueueProvider, execute_tool() (+2 more)

### Community 22 - "User Auth Serializers"
Cohesion: 0.11
Nodes (16): UserRepository, ForgotPasswordSerializer, LoginSerializer, SocialOAuthSerializer, TokenRefreshSerializer, AuthService, TokenService, AdminUserListView (+8 more)

### Community 23 - "Challenge & Checkpoint Models"
Cohesion: 0.12
Nodes (25): ChallengeAttempts, Meta, ChallengeCheckpoints, Meta, Challenges, Meta, CheckinLogs, Meta (+17 more)

### Community 24 - "PayOS Payment Service"
Cohesion: 0.08
Nodes (6): PayOSService, PayOSSecurityTests, PayOSCancelPaymentLinkView, PayOSCheckStatusView, PayOSCreatePaymentLinkView, PayOSWebhookView

### Community 25 - "Agent Runtime & Health Policy"
Cohesion: 0.09
Nodes (14): _append_tool_results(), _build_blocks(), health_policy_prompt(), Provider, _read_limit(), run_agent_loop(), _timing(), _tool_call_limits() (+6 more)

### Community 26 - "Community Feed & Incident Modal"
Cohesion: 0.12
Nodes (29): UserEcoProvider(), IncidentReportModal(), CommunityFigmaPage(), FEED_TABS, UserDashboardContent(), UserDashboardLayout(), ALLOWED_LOGO_TYPES, buildFormState() (+21 more)

### Community 27 - "Flash Sale & VNPay Tests"
Cohesion: 0.10
Nodes (10): is_configured(), VNPayTests, _client_ip(), _parse_order_id(), VNPayCancelView, VNPayConfigView, VNPayCreatePaymentView, VNPayIPNView (+2 more)

### Community 28 - "PayPal Checkout Tests"
Cohesion: 0.16
Nodes (3): cancel_checkout(), owned_order(), PayPalTests

### Community 29 - "Web Frontend Dependencies"
Cohesion: 0.08
Nodes (30): axios, leaflet, react-leaflet, @react-oauth/google, sharp, @supabase/supabase-js, tailwindcss, @tailwindcss/vite (+22 more)

### Community 30 - "Agent Tool Registry Tests"
Cohesion: 0.13
Nodes (10): ToolContext, RegistrySwitchTests, make_user(), QueueProvider, RegistryTests, SuggestTourDraftTests, vendor_context(), VendorAgentLoopTests (+2 more)

### Community 31 - "Flash Sale Pricing & Booking"
Cohesion: 0.12
Nodes (3): FlashSalePriceChangedError, TourBookingRequestSerializer, BookingTests

### Community 32 - "DeepSeek Provider & Errors"
Cohesion: 0.14
Nodes (11): AgentPipelineError, _deepseek_base_url(), DeepSeekProvider, get_provider(), _max_output_tokens(), normalize_deepseek_response(), _provider_timeout(), _RejectRedirects (+3 more)

### Community 33 - "Chatbot Analytics & PII"
Cohesion: 0.14
Nodes (16): AnalyticsProjectionTests, json_value(), redact(), rows_dataset(), validate_report_args(), customer_segments(), business_recommendations(), get_revenue_report() (+8 more)

### Community 34 - "Admin Profile & Notifications"
Cohesion: 0.11
Nodes (19): AdminProfileModal(), ROLE_LABELS, STATUS_LABELS, NotificationBell(), playNotificationSound(), SidebarRailTooltip(), VENDOR_LABELS, useSidebarCollapse() (+11 more)

### Community 35 - "Community Posts & Security"
Cohesion: 0.12
Nodes (3): CommunityService, CommunityInteractionsDbTests, NotificationStateTests

### Community 36 - "User Profile & Avatar Service"
Cohesion: 0.10
Nodes (6): UserProfileSerializer, Meta, save_avatar(), AvatarTests, UserProfileView, CommunityUploadTests

### Community 37 - "Vendor Tour Upload & Guides"
Cohesion: 0.09
Nodes (12): VendorTourImageUploadView, GuideTeammateSerializer, Meta, GuideTeamView, VendorApplicationStatsView, VendorBookingCreateView, VendorBookingsListView, VendorBookingStatusUpdateView (+4 more)

### Community 38 - "Vendor Sidebar & Profile Modal"
Cohesion: 0.11
Nodes (17): VendorAvatar(), cachedProfile(), VendorSidebar(), VendorProfileModal(), AdminDashboardPage(), PERIOD_OPTIONS, VendorApprovalsPage(), PartnerDashboardPage() (+9 more)

### Community 39 - "PayPal HTTP Client"
Cohesion: 0.17
Nodes (10): PayPalClient, PayPalError, accept_provider_result(), capture_checkout(), create_checkout(), ensure_payable(), owned_payment(), payment_summary() (+2 more)

### Community 40 - "Vendor Guide Serializers"
Cohesion: 0.12
Nodes (6): VendorGuideCreateSerializer, VendorGuideSerializer, Meta, GuideManagementTests, VendorGuideDetailView, VendorGuidesView

### Community 41 - "PayPal & Payout Views"
Cohesion: 0.13
Nodes (12): PayPalCaptureInput, PayPalOrderInput, PayoutAdminListView, PayoutExecuteView, RefundAdminListView, RevenueReportAdminView, PayPalCancelView, PayPalCaptureView (+4 more)

### Community 42 - "Community Impact & URLs"
Cohesion: 0.10
Nodes (8): AdminPostListView, CommunityImpactCounterView, CommunityPostCommentView, CommunityPostImageView, CommunityPostLikeView, NotificationDismissView, NotificationListView, NotificationMarkReadView

### Community 43 - "User Voucher Redemption"
Cohesion: 0.09
Nodes (6): RedeemRewardRequestSerializer, UserVoucherSerializer, Meta, ConservationDonateView, MyVouchersView, RedeemRewardView

### Community 45 - "Admin Review Frontend Tests"
Cohesion: 0.10
Nodes (3): react-test-renderer, react-test-renderer@18.3.1, social()

### Community 46 - "Eco Certificate Service"
Cohesion: 0.13
Nodes (5): CertificateService, CertificateServiceTests, MyBadgesView, MyCertificatesView, VerifyCertificateView

### Community 48 - "Tiered Flash Sale Pricing"
Cohesion: 0.11
Nodes (5): calculate_tiered_quote(), compute_tier_state(), normalize_price_tiers(), FlashSaleSecurityTests, FlashSaleTieredPricingAndAutoExtendTests

### Community 49 - "Vendor Trip Chat & Bookings"
Cohesion: 0.10
Nodes (3): VendorInboxServiceTests, VendorWalkInBookingTests, _get_owned_vendor_id()

### Community 50 - "Published Tour Agent Adapter"
Cohesion: 0.11
Nodes (3): published_summary(), TourExpiryTests, database_unavailable_response()

### Community 51 - "VNPay Payment Service"
Cohesion: 0.14
Nodes (17): _apply_vnpay_result(), _ascii_info(), build_query_hash_data(), cancel_checkout(), confirm_return(), create_checkout(), _credentials(), ensure_payable() (+9 more)

### Community 52 - "Admin Customer Review Service"
Cohesion: 0.13
Nodes (5): CustomerReviewAdminService, AdminCustomerReviewAccessTests, CustomerReviewAdminServiceTests, AdminCustomerReviewModerateView, AdminCustomerReviewsListView

### Community 53 - "Community Post Serializers"
Cohesion: 0.17
Nodes (10): Posts, Meta, PostCommentSerializer, PostCreateSerializer, PostListSerializer, community_image_storage(), save_post_image(), CommunityPostCreateView (+2 more)

### Community 54 - "Walking Route Caching Service"
Cohesion: 0.19
Nodes (6): cached_walking_route(), route_cache_key(), walking_route(), WalkingRouteUnavailable, WalkingRouteTests, WalkingRouteView

### Community 55 - "Registration & Profile Validation"
Cohesion: 0.14
Nodes (5): RegisterSerializer, UserProfileUpdateSerializer, PhoneValidationTests, PrivilegeEscalationTests, RegisterView

### Community 56 - "Vendor Business Logic Service"
Cohesion: 0.15
Nodes (3): summary(), VendorService, VendorDashboardReviewOverviewTests

### Community 57 - "Flash Sale API Views"
Cohesion: 0.24
Nodes (10): ActiveFlashSaleSessionView, AdminCampaignItemReviewView, AdminCampaignListView, AdminCampaignStatusView, AdminSessionCreateView, FlashSaleStreamView, VendorCampaignItemRegisterView, VendorRegistrationContextView (+2 more)

### Community 58 - "Vendor Application Onboarding"
Cohesion: 0.14
Nodes (4): VendorApplicationDetailSerializer, Meta, VendorServiceAndReviewTests, VendorApplicationDetailView

### Community 59 - "Three-Party Trip Chat Service"
Cohesion: 0.18
Nodes (3): TripChatService, TripChatSecurityTests, VendorTripChatMessagesView

### Community 60 - "Flash Sale Campaign Service"
Cohesion: 0.15
Nodes (4): summary(), FlashSaleService, FlashSaleActiveSessionDbTests, error_response()

### Community 62 - "Review Moderation Helpers"
Cohesion: 0.13
Nodes (5): compute_bayesian_score(), compute_top_tags(), guide_review_summary(), mask_customer_name(), needs_manual_review()

### Community 63 - "Web Image Optimization Script"
Cohesion: 0.12
Nodes (10): __dirname, main(), MANIFEST_PATH, optimizeImage(), PUBLIC_DIR, TARGET_IMAGES, WEB_ROOT, __dirname (+2 more)

### Community 64 - "Web SEO Prerender Script"
Cohesion: 0.20
Nodes (17): buildHeadTags(), buildRobotsTxt(), buildSitemapXml(), __dirname, DIST_DIR, escapeHtml(), escapeJsonLd(), fetchLiveTours() (+9 more)

### Community 65 - "Tour Pricing Pipeline"
Cohesion: 0.19
Nodes (4): calculate_tour_pricing(), _resolve_child_rate(), round_up_1000(), PricingAndValidationTests

### Community 67 - "Tour List & Review Serializers"
Cohesion: 0.17
Nodes (7): AdminTourListSerializer, Meta, TourReviewQuerySerializer, TourListSerializer, Meta, AdminTourReviewQueueView, StandardResultsSetPagination

### Community 68 - "Son Tra Trail Photography"
Cohesion: 0.12
Nodes (16): auth-3.jpeg (Son Tra Coastal Road Photo), auth-4.jpeg (Son Tra Coastal Road Photo), auth-register-bg.png (Son Tra Coastal Villas Sunset), landing-photo.jpeg (Son Tra Bay Golden Hour), Son Tra Peninsula, card-use-modes.png (Misty Coastal Mountain Ridge), card-use-modes.webp (Misty Coastal Mountain Ridge WebP), bai-bac.jpg (Bai Bac Banyan Trail) (+8 more)

### Community 69 - "Vendor Flash Sale Tests"
Cohesion: 0.17
Nodes (9): buttons(), modal(), mount(), openPublished(), registerButtons(), session, submit(), text() (+1 more)

### Community 72 - "Tour & Guide Review Form"
Cohesion: 0.19
Nodes (13): GUIDE_TAG_OPTIONS, InteractiveStarRow(), LOW_RATING_REASON_OPTIONS, STAR_RATING_LABELS, TOUR_TAG_OPTIONS, TourGuideReviewForm(), BANK_OPTIONS, BookingsPage() (+5 more)

### Community 73 - "Admin Tour Review Tests"
Cohesion: 0.17
Nodes (7): button(), buttons(), detail, mount(), openDetail(), pending, text()

### Community 76 - "Admin Voucher Views"
Cohesion: 0.18
Nodes (6): AdminRunWinbackCampaignView, AdminVoucherDetailView, AdminVoucherListCreateView, _parse_decimal(), _parse_dt(), _serialize_admin_voucher()

### Community 77 - "Conservation Fund & Refunds"
Cohesion: 0.15
Nodes (4): ConservationFundSecurityTests, ConservationFundAdminView, ConservationFundAllocateView, _get_conservation_fund_totals()

### Community 78 - "Tour Review Submission Service"
Cohesion: 0.23
Nodes (5): TourReviewInputSerializer, TourReviewConflict, TourReviewService, AdminTourReviewDetailView, AdminTourReviewView

### Community 79 - "Vendor Registration & Logo"
Cohesion: 0.20
Nodes (6): VendorRegisterSerializer, delete_vendor_logo(), _detect_image_ext(), save_vendor_logo(), vendor_logo_storage(), VendorRegisterView

### Community 80 - "React App & Error Boundary"
Cohesion: 0.18
Nodes (4): App(), ErrorBoundary, rootEl, initAnalytics()

### Community 82 - "Multi-Gateway Refund Service"
Cohesion: 0.17
Nodes (6): _detect_gateway(), _detect_payment_transaction(), list_admin_refunds(), process_admin_refund(), request_customer_refund(), RefundProcessAdminView

### Community 83 - "Vendor Departure Calendar"
Cohesion: 0.31
Nodes (12): buildDayRowLanes(), DepartureCalendar(), formatVietnameseFullDate(), FULL_WEEKDAYS, getEventBlockColors(), getWeekStart(), normalizeDateKey(), parseDateKey() (+4 more)

### Community 88 - "Vendor Company Profile API"
Cohesion: 0.26
Nodes (4): VendorCompanyProfileSerializer, Meta, VendorCompanyProfileUpdateSerializer, VendorCompanyProfileView

### Community 90 - "Learning Analytics Tour Image"
Cohesion: 0.17
Nodes (11): Assessment Result (L/R/W/S 4-Skill Scores), Data Collector API, ERPNext Source Data Layer, Web Admin Learning Progress Dashboard, LLM Generative AI (OpenAI / Gemini), Performance Analyzer (Actual vs Target Gap), Personalized Progress Report PDF, RAG & Prompt Engineering (Student Context + IELTS Criteria) (+3 more)

### Community 91 - "User Trip Chat Page"
Cohesion: 0.35
Nodes (11): FITNESS_LABELS, formatTripCode(), formatTripDate(), formatTripRoomTitle(), getInitials(), GuideProfileCard(), MemberProfileCard(), normalizeDateParam() (+3 more)

### Community 92 - "IDOR & Community Incidents"
Cohesion: 0.20
Nodes (3): IDORAndCommunitySecurityTests, incidents(), IncidentReportCreateView

### Community 93 - "Agent Tour Search Tests"
Cohesion: 0.27
Nodes (6): ToolArchitectureTests, _order_by_difficulty_priority(), _parse_filters(), search_published_tours(), search_tours(), _string_or_none()

### Community 94 - "Tour Detail & Checkpoint Serializers"
Cohesion: 0.18
Nodes (4): CheckpointSerializer, Meta, TourDetailSerializer, Meta

### Community 95 - "Web Entry HTML & Metadata"
Cohesion: 0.18
Nodes (11): Canonical Domain (https://sontrareloop.vn/), index.html Entry Document, Green Points & 10% ESG Conservation Fund, Google Fonts (Be Vietnam Pro, Fraunces, Inter, Roboto), Hero Image (hero-sontra.png), Landing Logo (/assets/figma/landing-logo.png), Frontend Module Entry (/src/main.jsx), Sơn Trà REloop Ecotourism Platform (+3 more)

### Community 102 - "Backend Python Dependencies"
Cohesion: 0.28
Nodes (9): Django (>=5.2,<6.0), django-cors-headers (>=4.3), djangorestframework (>=3.15), Backend Python Requirements, Pillow (>=12.2,<14), psycopg2-binary (>=2.9.9), PyJWT (>=2.8.0), python-dotenv (>=1.0) (+1 more)

### Community 103 - "CMS & Chat History Models"
Cohesion: 0.36
Nodes (6): ChatFeedbacks, Meta, ChatHistories, Meta, NotificationUserState, Meta

### Community 105 - "Flash Sale SSE Stream"
Cohesion: 0.43
Nodes (4): format_sse(), get_stream_state(), wait_for_next_event(), event_stream()

### Community 106 - "Points Ledger API"
Cohesion: 0.29
Nodes (3): PointsLedgerSerializer, Meta, PointsLedgerView

### Community 110 - "Admin Vendor Applications"
Cohesion: 0.29
Nodes (3): VendorApplicationListSerializer, Meta, VendorApplicationsView

### Community 112 - "Web Build & Test Scripts"
Cohesion: 0.29
Nodes (7): scripts, build, build:spa, dev, optimize-images, preview, test

### Community 113 - "Vendor Data Context & Formatters"
Cohesion: 0.48
Nodes (4): VendorDataContext, VendorDataProvider(), formatDateVN(), formatVND()

### Community 115 - "Client Flash Sale Pricing"
Cohesion: 0.53
Nodes (3): calculateClientTierQuote(), computeClientTierState(), tieredItem

### Community 116 - "Eco-Fintech Hero Artwork"
Cohesion: 0.33
Nodes (6): auth-ui-hero.png (3D Glass Ribbon Wave), card-green-points.png (FLORA Green Visa Card), card-green-points.webp (FLORA Green Visa Card WebP), Eco-Fintech & Sustainability Theme, hero-sontra.png (Eco-Fintech Contours Artwork), hero-sontra.webp (Eco-Fintech Contours Artwork WebP)

### Community 117 - "Figma Auth UI Icons"
Cohesion: 0.33
Nodes (6): Figma Auth UI Monochrome Icon Set (#6B7A72), icon-eye.svg (Eye Visibility Icon), icon-lock.svg (Password Lock Icon), icon-mail.svg (Email Envelope Icon), icon-phone.svg (Phone Handset Icon), icon-user.svg (User Profile Icon)

### Community 121 - "Tour Avatar Frame Media"
Cohesion: 0.40
Nodes (3): DUT 20/11 Vietnamese Teachers' Day Framed Avatar, Facebook Mobile Profile Screenshot (Thai Toan), DUT 20/11 Teachers' Day Avatar Frame Template

### Community 122 - "Son Tra Brand Logo Assets"
Cohesion: 0.70
Nodes (5): auth-1.png (Son Tra Brand Logo), auth-2.png (Son Tra Brand Logo), landing-hero.png (Son Tra Brand Logo), landing-logo.png (Son Tra Brand Logo), Son Tra Footprint & Douc Langur Brand Mark

### Community 125 - "Urban Traffic Tour Photo"
Cohesion: 0.50
Nodes (3): Bitexco Financial Tower, Ho Chi Minh City Dusk Street Traffic Scene, Traffic Incident Hotline 1022 LED Sign

### Community 127 - "Son Tra ReLoop Brand Emblem"
Cohesion: 0.50
Nodes (3): Red-Shanked Douc Langur Footprint & Mountain Emblem, Infinity Heart Loop Wordmark Motif, SON TRA ReLoop Brand Logo

## Knowledge Gaps
- **36 isolated node(s):** `python-dotenv (>=1.0)`, `psycopg2-binary (>=2.9.9)`, `PyJWT (>=2.8.0)`, `requests (>=2.32,<3)`, `Pillow (>=12.2,<14)` (+31 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 956 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **96 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `TourService` connect `Orders & Tour Routes` to `Trip Field Operations`, `User & Staff Models`, `Chatbot Admin Security`, `OAuth & Incident Views`, `Booking Voucher Validation`, `Flash Sale & Notification Models`, `Agent Prompt & Health Tests`, `Notifications & SSE Broadcasts`, `Challenge & Checkpoint Models`, `PayOS Payment Service`, `Flash Sale & VNPay Tests`, `PayPal Checkout Tests`, `Flash Sale Pricing & Booking`, `PayPal HTTP Client`, `Published Tour Agent Adapter`, `Admin Customer Review Service`, `Flash Sale Campaign Service`, `Review Moderation Helpers`, `Customer Bookings & Reviews`, `Vendor Tour Detail & Formatting`, `Flash Sale Session Serializers`, `Winback Voucher Command`, `Tour Review Submission Service`, `Tour Approval Review Tests`, `IDOR & Community Incidents`, `Agent Tour Search Tests`, `Haversine Route & Schedules`, `Vendor Tour Delete & Detail`, `Review Reporting & Parsing`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Are the 52 inferred relationships involving `TourService` (e.g. with `IDORAndCommunitySecurityTests` and `published_summary()`) actually correct?**
  _`TourService` has 52 INFERRED edges - model-reasoned connections that need verification._
- **What connects `python-dotenv (>=1.0)`, `psycopg2-binary (>=2.9.9)`, `PyJWT (>=2.8.0)` to the rest of the system?**
  _36 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Trip Field Operations` be split into smaller, more focused modules?**
  _Cohesion score 0.042053184910327765 - nodes in this community are weakly interconnected._
- **Why does `Users` connect `User & Staff Models` to `Trip Field Operations`, `Orders & Tour Routes`, `OAuth & Incident Views`, `Booking Voucher Validation`, `Flash Sale & Notification Models`, `Notifications & SSE Broadcasts`, `User Auth Serializers`, `Challenge & Checkpoint Models`, `Agent Runtime & Health Policy`, `Flash Sale & VNPay Tests`, `PayPal Checkout Tests`, `Community Posts & Security`, `User Profile & Avatar Service`, `Vendor Guide Serializers`, `User Voucher Redemption`, `JWT Token Service & Tests`, `Community Post Serializers`, `Registration & Profile Validation`, `Vendor Business Logic Service`, `Vendor Application Onboarding`, `Auth Service & OAuth Login`, `Vendor Registration & Logo`, `Tour Approval Review Tests`, `Vendor Access Control Tests`, `CMS & Chat History Models`, `Vendor Tour CRUD Tests`, `Supabase & Backend JWT Auth`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Are the 32 inferred relationships involving `Users` (e.g. with `Notifications` and `UserRepository`) actually correct?**
  _`Users` has 32 INFERRED edges - model-reasoned connections that need verification._
- **Should `Orders & Tour Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.05789473684210526 - nodes in this community are weakly interconnected._