# DineDesk ERD

8 entities, 6 relationships. Opens as a diagram in VS Code (Markdown Preview Mermaid Support), GitHub, or https://mermaid.live.

```mermaid
erDiagram
    USERS |o--o{ ORDERS : "creates"
    DINING_TABLES |o--o{ ORDERS : "hosts"
    ORDERS ||--o{ ORDER_ITEMS : "contains"
    MENU_ITEMS ||--o{ ORDER_ITEMS : "appears on"
    ORDERS ||--o| PAYMENTS : "is settled by"
    MENU_ITEMS ||--o{ MENU_PRICE_AUDIT : "price changes logged in"

    RESTAURANT_PROFILE {
        int id PK
        varchar name
        varchar address
        varchar logo_url
    }
    USERS {
        int id PK
        varchar username UK
        varchar password_hash
        varchar full_name
        enum role "admin, cashier, kitchen"
        timestamp created_at
    }
    DINING_TABLES {
        int id PK
        varchar table_number UK
        tinyint seat_capacity
        enum section
        enum status
    }
    MENU_ITEMS {
        int id PK
        varchar name
        varchar category
        varchar description
        decimal base_price
        varchar photo_url
        boolean is_available
    }
    ORDERS {
        int id PK
        enum order_type "dine_in, pickup"
        int table_id FK
        varchar customer_name
        varchar customer_phone
        int created_by FK
        enum status "open, paid"
        datetime opened_at
        datetime closed_at
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int menu_item_id FK
        tinyint quantity
        decimal unit_price "snapshot by trigger"
        enum status "new, preparing, ready, served"
        varchar special_instructions
    }
    PAYMENTS {
        int id PK
        int order_id FK,UK
        decimal subtotal
        decimal tip_amount
        decimal discount_amount
        decimal total
        enum method "cash, qr"
        decimal cash_tendered
        decimal change_due
        datetime created_at
    }
    MENU_PRICE_AUDIT {
        int id PK
        int menu_item_id FK
        decimal old_price
        decimal new_price
        datetime changed_at
    }
```

| # | Relationship | Cardinality | FK |
|---|---|---|---|
| 1 | users creates orders | 1 : N (created_by becomes NULL if the user is deleted) | `orders.created_by` |
| 2 | dining_tables hosts orders | 1 : N (pickup orders have no table) | `orders.table_id` |
| 3 | orders contains order_items | 1 : N (an order can be left with 0 lines after removing them) | `order_items.order_id` |
| 4 | menu_items appears on order_items | 1 : N | `order_items.menu_item_id` |
| 5 | orders is settled by payments | 1 : 1 | `payments.order_id` (UNIQUE) |
| 6 | menu_items has menu_price_audit | 1 : N | `menu_price_audit.menu_item_id` |

`order_items` is the junction that resolves the M:N between orders and menu_items.
`restaurant_profile` is a standalone single row (white-label settings).
