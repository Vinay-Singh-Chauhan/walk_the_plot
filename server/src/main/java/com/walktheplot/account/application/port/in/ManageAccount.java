package com.walktheplot.account.application.port.in;

import com.walktheplot.account.domain.Account;
import com.walktheplot.account.domain.Height;
import java.util.Optional;

/** The signed-in walker's own account. The account always comes from the token, never from the request. */
public interface ManageAccount {

    Account get(String rawToken);

    Account changeHeight(String rawToken, Optional<Height> height);

    /** Ends this session only. */
    void signOut(String rawToken);

    /** Removes the account and everything saved with it, and ends every session. */
    void delete(String rawToken);
}
