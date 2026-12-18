import React, { useEffect, useState } from "react";
import GenericTable from "../../Elements/Table/Table";
import { TableColumn } from "../../Elements/Table/types";
import { Chip, Alert, Tooltip } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { callAPI, fetchFilterValues } from "../../../api/crudFactory";

interface UserData {
  id: number;
  first_name: string;
  email: string;
  mobile_number: string;
  status: string;
  plan_type: string;
  user_type: string;
  created_at: string;
  usage_channel: string;
  signup_channel: string;
  last_login_channel: string;
  last_login_at: string | null;
  auto_pay_status?: string | null;
  cancel_reason?: string | null;
  family_member?: string;
  has_family?: string;
  family_count?: number;
  family_members?: Array<{ id: number; name: string; relationship?: string }>;
}

const Users: React.FC = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserData[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchUsers = async (
    currentPage: number,
    currentFilters: Record<string, string>
  ) => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page: currentPage + 1,
        page_size: rowsPerPage,
      };

      const filterEntries = Object.entries(currentFilters).filter(
        ([_, v]) => v.trim() !== ""
      );
      filterEntries.forEach(([field, value]) => {
        if (field === "status") {
          params[field] = value.toLowerCase();
        } else if (field === "incomplete_user") {
          params[field] = value === "Incomplete users" ? "true" : "false";
        } else if (field === "usage_channel") {
          params[field] = value.toLowerCase();
        } else if (field === "has_family") {
          params[field] = value === "With family members" ? "true" : "false";
        } else {
          params[field] = value.trim();
        }
      });

      const endpoint = "api/admin/users";
      const response = await callAPI({
        endpoint,
        method: "get",
        params,
      });

      const responseData = response?.data;
      if (!responseData) {
        throw new Error("No data in response");
      }

      const fetchedUsers = Array.isArray(responseData.data)
        ? responseData.data
        : [];
      const fetchedTotal =
        typeof responseData.total === "number" ? responseData.total : 0;

      setUsers(fetchedUsers);
      setTotalCount(fetchedTotal);
    } catch (error) {
      console.error("Failed to fetch users:", error);
      setError("Failed to load users. Please try again.");
      setUsers([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  };

  const fetchFilterOptions = async (
    field: keyof UserData,
    searchValue: string
  ) => {
    if (!searchValue.trim()) {
      return [];
    }

    try {
      const searchFamily = async (): Promise<string[]> => {
        try {
          const res = await callAPI({
            endpoint: "api/admin/family-members/search",
            method: "get",
            params: { q: searchValue.trim() },
          });
          return Array.isArray(res?.data?.data) ? res.data.data : [];
        } catch {
          return [];
        }
      };
      if (field === "family_member") {
        return await searchFamily();
      }
      if (field === "first_name") {
        // Name filter also suggests family member names; the backend maps
        // them to the account that owns the member.
        const [own, family] = await Promise.all([
          fetchFilterValues("user", "first_name", searchValue).catch(() => []),
          searchFamily(),
        ]);
        return Array.from(new Set([...(own || []), ...family]));
      }
      const uniqueValues = await fetchFilterValues(
        "user",
        field as string,
        searchValue
      );
      return uniqueValues;
    } catch (error) {
      console.error(`Failed to fetch filter options for ${field}:`, error);
      return [];
    }
  };

  useEffect(() => {
    fetchUsers(page, filters);
  }, [page, rowsPerPage, filters]);

  const columns: TableColumn<UserData>[] = [
    {
      id: "first_name",
      label: "Name",
      filterable: true,
      width: "200px",
    },
    {
      id: "family_member",
      label: "Family",
      filterable: true,
      width: "120px",
      render: (_value: any, row: UserData) => {
        const count = row.family_count ?? 0;
        if (!count) return "—";
        const names = (row.family_members ?? [])
          .map((m) => (m.relationship ? `${m.name} (${m.relationship})` : m.name))
          .join(", ");
        return (
          <Tooltip title={names} arrow>
            <Chip
              label={`+${count} member${count > 1 ? "s" : ""}`}
              color="success"
              variant="outlined"
              size="small"
              clickable
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/dashboard/users/view/${row.id}`);
              }}
            />
          </Tooltip>
        );
      },
    },
    {
      id: "has_family",
      label: "Family Members",
      filterable: true,
      filterOnly: true,
      filterOptions: ["With family members", "Without family members"],
    },
    {
      id: "email",
      label: "Email",
      filterable: true,
      width: "250px",
    },
    {
      id: "mobile_number",
      label: "Mobile",
      filterable: true,
      width: "250px",
    },
    {
      id: "plan_type",
      label: "Subscription",
      filterable: true,
      filterOptions: ["Free", "Premium", "Cancelled"],
      render: (_value: string, row: UserData) => {
        const isCancelled =
          (row.auto_pay_status ?? "").toLowerCase() === "cancelled";
        return (
          <Chip
            label={isCancelled ? "Cancelled" : row.plan_type || "Free"}
            color={isCancelled ? "warning" : row.plan_type === "Free" ? "default" : "success"}
            size="small"
          />
        );
      },
    },
    {
      id: "usage_channel",
      label: "Channel",
      filterable: true,
      filterOptions: ["Android", "Web", "Both"],
      render: (value: string) => {
        const label = value
          ? value.charAt(0).toUpperCase() + value.slice(1)
          : "Unknown";
        const colorMap: Record<string, "default" | "primary" | "secondary" | "success" | "warning"> = {
          Android: "success",
          Web: "primary",
          Both: "warning",
        };
        return (
          <Chip
            label={label}
            color={colorMap[label] ?? "default"}
            size="small"
          />
        );
      },
    },
    {
      id: "status",
      label: "Status",
      filterable: true,
      filterOptions: ["Active", "Inactive"],
      render: (value: any) => {
        if (!value) {
          return <Chip label="N/A" color="default" />;
        }
        const formattedValue =
          value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
        return (
          <Chip
            label={formattedValue}
            color={formattedValue === "Active" ? "success" : "default"}
          />
        );
      },
    },
    {
      id: "user_type",
      label: "User Type",
      filterable: true,
      filterOptions: ["Customer", "Astrologer", "Admin"],
    },
    {
      id: "incomplete_user",
      label: "Profile Status",
      filterable: true,
      filterOnly: true,
      filterOptions: ["Incomplete users", "Complete users"],
    },
    {
      id: "created_at",
      label: "Installed At",
      filterable: false,
      width: "180px",
      render: (value: string | null) => {
        if (!value) {
          return "N/A";
        }
        const date = new Date(value);
        return date.toLocaleString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        });
      },
    },
  ];

  const handleAdd = () => {
    navigate("/dashboard/users/new");
  };

  const handleView = (row: UserData) => {
    navigate(`/dashboard/users/view/${row?.id}`);
  };

  const handleEdit = (row: UserData) => {
    navigate(`/dashboard/users/edit/${row?.id}`);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handleRowsPerPageChange = (newRowsPerPage: number) => {
    setRowsPerPage(newRowsPerPage);
    setPage(0);
  };

  const handleFilterChange = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setPage(0);
  };

  return (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <GenericTable<UserData>
        title="User Management"
        data={users}
        columns={columns}
        totalCount={totalCount}
        onAdd={handleAdd}
        onView={handleView}
        onEdit={handleEdit}
        getRowId={(row) => row.id}
        tableHeight="calc(100vh - 250px)"
        initialRowsPerPage={rowsPerPage}
        onPageChange={handlePageChange}
        onRowsPerPageChange={handleRowsPerPageChange}
        onFetchFilterOptions={fetchFilterOptions}
        onFilterChange={handleFilterChange}
        page={page}
        rowsPerPage={rowsPerPage}
        loading={loading}
      />
    </>
  );
};

export default Users;