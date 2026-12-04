# Lưu Nhật Các

Lưu Nhật Các is a personal Vietnamese Lunar-Solar calendar, auspicious date selection, and Tử Vi Đẩu Số application designed for individual reflection without shared couple or family accounts.

## Language

**Bản Mệnh**:
The single, exclusive natal birth profile (name, gender, solar birth date, and traditional birth hour) belonging to the signed-in owner of a **Két Cá Nhân**.
_Avoid_: Member, PersonId, Couple profile, FamilyMember

**Chế Độ Mở Tự Do (Guest Mode)**:
The default unauthenticated application state allowing immediate access to the public Lunar-Solar calendar, solar terms, auspicious hours, weather, and **Kho Tri Thức Mặc Định**.
_Avoid_: Anonymous login, Trial mode, Unregistered account

**Cổng Xác Thực Ngữ Cảnh (Progressive Auth Gate)**:
The contextual authentication prompt triggered only when a visitor in **Chế Độ Mở Tự Do (Guest Mode)** opens a personalized feature tied to **Bản Mệnh** or private records.
_Avoid_: Startup login wall, Mandatory onboarding screen

**Kho Tri Thức Mặc Định**:
The read-only curated encyclopedia of stars, twelve palaces, Trạch Nhật rules, festivals, and classical Tử Vi treatises shipped with the application for shared public and personal consultation.
_Avoid_: User data, Knowledge cache, Synced table

**Két Cá Nhân**:
The isolated private workspace and personal record store scoped strictly to one owner account after passing the **Cổng Xác Thực Ngữ Cảnh (Progressive Auth Gate)**, holding **Bản Mệnh**, events, journals, and AI consultations.
_Avoid_: Family space, Shared vault, Local database

**Khóa Dữ Liệu Bọc (Wrapped DEK)**:
A protected copy of an owner's personal encryption key unlocked by their account password and re-wrapped through **Mã Xác Thực OTP** verification so **Két Cá Nhân** preserves all private records across password resets.
_Avoid_: Raw password, API secret, Session token, Manual recovery phrase

**Mã Xác Thực OTP**:
A time-limited six-digit verification code sent to the owner's email to confirm new account registration and authorize password-reset key recovery inside **Cổng Xác Thực Ngữ Cảnh (Progressive Auth Gate)**.
_Avoid_: Recovery link, Magic link, SMS verification code

**Tâm Điểm Ngày Mới**:
The daily observatory digest highlighting today's Lunar-Solar date, solar term, auspicious hours, local weather, and—when signed in—personalized fortune cues and upcoming milestones for **Bản Mệnh**.
_Avoid_: Morning news popup, Couple briefing

**Hàng Đợi Vi Sai (Sync Outbox)**:
The pending list of encrypted personal changes recorded in **Két Cá Nhân** while offline, queued for automatic reconciliation once connectivity returns.
_Avoid_: Manual backup queue, Apps Script export
