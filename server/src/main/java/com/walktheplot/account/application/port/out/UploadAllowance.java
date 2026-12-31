package com.walktheplot.account.application.port.out;

import com.walktheplot.account.domain.AccountId;

/** How often one account may upload. */
public interface UploadAllowance {

    /** @throws com.walktheplot.account.application.AccountExceptions.TooManyUploads when nothing is left */
    void spendOne(AccountId account);
}
