package com.walktheplot.shared.domain;

public enum ReportStatus {
    DRAFT, CONFIRMED, FIXED, DELETED;

    public boolean isPublic() {
        return this == CONFIRMED || this == FIXED;
    }
}
